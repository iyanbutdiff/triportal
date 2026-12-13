import express from 'express';
import cors    from 'cors';
import dotenv  from 'dotenv';
import { randomBytes } from 'crypto';
import { pathToFileURL } from 'url';
import pool    from './db.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

dotenv.config();

const app  = express();
const PORT = process.env.API_PORT || 4000;

app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim()) : true,
}));
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    await q('SELECT 1 AS database_ok');
    res.json({ ok: true, database: 'supabase-postgresql' });
  } catch (error) {
    res.status(503).json({
      ok: false,
      database: 'supabase-postgresql',
      error: error instanceof Error ? error.message : 'Database unavailable',
    });
  }
});

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/auth/google/callback';
const GOOGLE_FRONTEND_CALLBACK_URI = process.env.GOOGLE_FRONTEND_CALLBACK_URI || 'http://localhost:5173/auth/google/callback';
const googleOauthStates = new Map();

const redirectGoogleError = (res, message) => {
  res.redirect(`${GOOGLE_FRONTEND_CALLBACK_URI}?error=${encodeURIComponent(message)}`);
};

const audit = async (req, action, entityType = null, entityId = null, description = null) => {
  try {
    await q(
      `INSERT INTO audit_logs (user_id,user_email,action,entity_type,entity_id,description,ip_address)
       VALUES (?,?,?,?,?,?,?)`,
      [req.user?.id || null, req.user?.email || 'anonymous', action, entityType, entityId, description, req.ip || null]
    );
  } catch {
    // Audit failure must not hide a completed or denied security action.
  }
};

const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    audit(req, 'ACCESS_DENIED', 'route', null, `${req.method} ${req.originalUrl}`);
    return res.status(403).json({ error: 'BPLD administrator access required' });
  }
  next();
};

app.use('/api', (req, res, next) => {
  if ([
    '/auth/login',
    '/auth/register',
    '/auth/google',
    '/auth/google/callback',
    '/auth/google/session',
    '/payment-methods/gcash',
  ].includes(req.path)) return next();
  return requireAuth(req, res, next);
});

app.use(['/api/operators', '/api/drivers', '/api/permits'],
  (req, res, next) => req.method === 'GET' ? next() : requireAdmin(req, res, next));

app.use('/api/tricycles', (req, res, next) => {
  if (req.method === 'GET' || (req.method === 'POST' && req.user?.role === 'operator')) return next();
  return requireAdmin(req, res, next);
});

app.use('/api/sms', (req, res, next) => req.method === 'GET' ? next() : requireAdmin(req, res, next));

app.use('/api/payments', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'POST') return next();
  return requireAdmin(req, res, next);
});

app.use(['/api/stats', '/api/reports', '/api/settings', '/api/fee-schedule', '/api/audit-logs'],
  requireAdmin);

const sendSmsProvider = async (phone, message) => {
  if (!process.env.SMS_API_URL || !process.env.SMS_API_KEY) {
    return { status: 'sent', provider: 'mock', errorMsg: null };
  }
  try {
    const response = await fetch(process.env.SMS_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.SMS_API_KEY}`,
      },
      body: JSON.stringify({ to: phone, message }),
      signal: AbortSignal.timeout(Number(process.env.SMS_TIMEOUT_MS || 10000)),
    });
    if (!response.ok) return { status: 'failed', provider: 'provider', errorMsg: `HTTP ${response.status}` };
    return { status: 'sent', provider: 'provider', errorMsg: null };
  } catch (error) {
    return { status: 'failed', provider: 'provider', errorMsg: error instanceof Error ? error.message : 'SMS provider unavailable' };
  }
};

// ── helpers ────────────────────────────────────────────────
const q = (sql, params) => pool.query(sql, params);

const getAccountOperatorId = async (user) => {
  if (user.operator_id) return Number(user.operator_id);
  if (user.role === 'driver' && user.driver_id) {
    const [rows] = await q('SELECT operator_id FROM drivers WHERE id=?', [user.driver_id]);
    return rows[0] ? Number(rows[0].operator_id) : null;
  }
  if (user.role === 'operator') {
    const [rows] = await q('SELECT id FROM operators WHERE lower(email)=lower(?)', [user.email]);
    return rows[0] ? Number(rows[0].id) : null;
  }
  return null;
};

const denyAccess = async (req, res, entityType, entityId, description) => {
  await audit(req, 'ACCESS_DENIED', entityType, entityId, description);
  return res.status(403).json({ error: 'You do not have permission to access this record' });
};

// ============================================================
// OPERATORS
// ============================================================
app.get('/api/operators', async (req, res) => {
  try {
    let rows;
    if (req.user.role === 'admin') {
      [rows] = await q('SELECT * FROM operators ORDER BY last_name ASC');
    } else {
      const operatorId = await getAccountOperatorId(req.user);
      [rows] = operatorId
        ? await q('SELECT * FROM operators WHERE id=?', [operatorId])
        : [[]];
    }
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/operators/:id', async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      const operatorId = await getAccountOperatorId(req.user);
      if (!operatorId || operatorId !== Number(req.params.id)) {
        return denyAccess(req, res, 'operator', req.params.id, 'Attempted to access another operator profile');
      }
    }
    const [rows] = await q('SELECT * FROM operators WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/operators', async (req, res) => {
  try {
    const { operator_no, first_name, last_name, middle_name, email, phone, address, birth_date, status } = req.body;
    const [result] = await q(
      `INSERT INTO operators (operator_no,first_name,last_name,middle_name,email,phone,address,birth_date,status,registered_at)
       VALUES (?,?,?,?,?,?,?,?,?,CURDATE())`,
      [operator_no, first_name, last_name, middle_name, email, phone, address, birth_date, status || 'active']
    );
    const [rows] = await q('SELECT * FROM operators WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/operators/:id', async (req, res) => {
  try {
    const { first_name, last_name, middle_name, email, phone, address, birth_date, status } = req.body;
    await q(
      `UPDATE operators SET first_name=?,last_name=?,middle_name=?,email=?,phone=?,address=?,birth_date=?,status=? WHERE id=?`,
      [first_name, last_name, middle_name, email, phone, address, birth_date, status, req.params.id]
    );
    const [rows] = await q('SELECT * FROM operators WHERE id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/operators/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    await q('UPDATE operators SET status=? WHERE id=?', [status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// DRIVERS
// ============================================================
app.get('/api/drivers', async (req, res) => {
  try {
    let scope = '';
    const params = [];
    if (req.user.role === 'operator') {
      const operatorId = await getAccountOperatorId(req.user);
      if (!operatorId) return res.json([]);
      scope = 'WHERE d.operator_id=?';
      params.push(operatorId);
    } else if (req.user.role === 'driver') {
      scope = 'WHERE d.id=?';
      params.push(req.user.driver_id || 0);
    } else if (req.user.role !== 'admin') {
      return denyAccess(req, res, 'driver', null, 'Attempted to list driver records');
    }
    const [rows] = await q(
      `SELECT d.*, CONCAT(o.first_name,' ',o.last_name) AS operator_name
       FROM drivers d
       LEFT JOIN operators o ON o.id = d.operator_id
       ${scope}
       ORDER BY d.last_name ASC`,
      params
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/drivers/:id', async (req, res) => {
  try {
    if (req.user.role === 'driver' && Number(req.user.driver_id) !== Number(req.params.id)) {
      return denyAccess(req, res, 'driver', req.params.id, 'Attempted to access another driver profile');
    }
    const [rows] = await q('SELECT * FROM drivers WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'operator') {
      const operatorId = await getAccountOperatorId(req.user);
      if (!operatorId || operatorId !== Number(rows[0].operator_id)) {
        return denyAccess(req, res, 'driver', req.params.id, 'Attempted to access a driver outside own operator account');
      }
    } else if (!['admin','driver'].includes(req.user.role)) {
      return denyAccess(req, res, 'driver', req.params.id, 'Attempted to access driver record');
    }
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/drivers', async (req, res) => {
  try {
    const { driver_no, first_name, last_name, middle_name, email, phone, address, license_no, license_expiry, operator_id, status } = req.body;
    const [result] = await q(
      `INSERT INTO drivers (driver_no,first_name,last_name,middle_name,email,phone,address,license_no,license_expiry,operator_id,status,registered_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,CURDATE())`,
      [driver_no, first_name, last_name, middle_name, email, phone, address, license_no, license_expiry, operator_id, status || 'active']
    );
    const [rows] = await q('SELECT * FROM drivers WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/drivers/:id', async (req, res) => {
  try {
    const { first_name, last_name, middle_name, email, phone, address, license_no, license_expiry, operator_id, status } = req.body;
    await q(
      `UPDATE drivers SET first_name=?,last_name=?,middle_name=?,email=?,phone=?,address=?,license_no=?,license_expiry=?,operator_id=?,status=? WHERE id=?`,
      [first_name, last_name, middle_name, email, phone, address, license_no, license_expiry, operator_id, status, req.params.id]
    );
    const [rows] = await q('SELECT * FROM drivers WHERE id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/drivers/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    await q('UPDATE drivers SET status=? WHERE id=?', [status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// TRICYCLES
// ============================================================
app.get('/api/tricycles', async (req, res) => {
  try {
    let scope = '';
    const params = [];
    if (req.user.role !== 'admin') {
      const operatorId = await getAccountOperatorId(req.user);
      if (!operatorId) return res.json([]);
      scope = 'WHERE operator_id=?';
      params.push(operatorId);
    }
    const [rows] = await q(`SELECT * FROM tricycles ${scope} ORDER BY plate_no ASC`, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/tricycles', async (req, res) => {
  try {
    const { plate_no, body_no, make, model, year } = req.body;
    if (![plate_no, body_no, make, model].every(value => typeof value === 'string' && value.trim())) {
      return res.status(400).json({ error: 'Plate number, body number, make, and model are required' });
    }

    const vehicleYear = Number(year);
    if (!Number.isInteger(vehicleYear) || vehicleYear < 1900 || vehicleYear > new Date().getFullYear() + 1) {
      return res.status(400).json({ error: 'Enter a valid tricycle model year' });
    }

    const operatorId = req.user.role === 'admin'
      ? Number(req.body.operator_id)
      : await getAccountOperatorId(req.user);
    if (!Number.isSafeInteger(operatorId) || operatorId <= 0) {
      return res.status(400).json({ error: 'Select a valid operator for this tricycle' });
    }
    const [operators] = await q('SELECT id FROM operators WHERE id=?', [operatorId]);
    if (!operators.length) return res.status(400).json({ error: 'The selected operator does not exist' });

    const [result] = await q(
      `INSERT INTO tricycles (plate_no,body_no,make,model,year,operator_id,status)
       VALUES (?,?,?,?,?,?, 'active') RETURNING *`,
      [plate_no.trim().toUpperCase(), body_no.trim(), make.trim(), model.trim(), vehicleYear, operatorId]
    );
    const tricycle = result.rows[0];
    await audit(req, 'TRICYCLE_CREATED', 'tricycle', tricycle.id, `Tricycle ${tricycle.plate_no} registered`);
    res.status(201).json(tricycle);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'A tricycle with this plate number already exists' });
    console.error('Tricycle creation failed:', error);
    res.status(500).json({ error: 'Could not create tricycle' });
  }
});

// ============================================================
// PERMITS
// ============================================================
app.get('/api/permits', async (req, res) => {
  try {
    let scopeSql = '';
    const params = [];
    if (req.user.role === 'operator') {
      const operatorId = await getAccountOperatorId(req.user);
      if (!operatorId) return res.json([]);
      scopeSql = 'WHERE p.operator_id = ? AND p.driver_id IS NULL';
      params.push(operatorId);
    } else if (req.user.role === 'driver' && req.user.driver_id) {
      scopeSql = 'WHERE p.driver_id = ?';
      params.push(req.user.driver_id);
    } else if (req.user.role !== 'admin') {
      scopeSql = 'WHERE 1=0';
    }
    const [rows] = await q(
      `SELECT p.*,
              CONCAT(o.first_name,' ',o.last_name) AS operator_name,
              o.phone  AS operator_phone,
              o.address AS operator_address,
              t.plate_no, t.body_no, t.make, t.model, t.year,
              DATEDIFF(p.expiry_date, CURDATE()) AS days_until_expiry
       FROM permits p
       JOIN operators  o ON o.id = p.operator_id
       LEFT JOIN tricycles t ON t.id = p.tricycle_id
       ${scopeSql}
       ORDER BY p.expiry_date ASC`
      , params
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/permits/:id', async (req, res) => {
  try {
    let sql = 'SELECT * FROM permits WHERE id = ?';
    const params = [req.params.id];
    if (req.user.role === 'operator') {
      const operatorId = await getAccountOperatorId(req.user);
      if (!operatorId) return denyAccess(req, res, 'permit', req.params.id, 'Account has no linked operator');
      sql += ' AND operator_id = ? AND driver_id IS NULL';
      params.push(operatorId);
    } else if (req.user.role === 'driver') {
      if (!req.user.driver_id) return denyAccess(req, res, 'permit', req.params.id, 'Account has no linked driver');
      sql += ' AND driver_id = ?';
      params.push(req.user.driver_id);
    }
    const [rows] = await q(sql, params);
    if (!rows.length) {
      if (['operator','driver'].includes(req.user.role)) {
        await audit(req, 'ACCESS_DENIED', 'permit', req.params.id, 'Attempted to access a permit outside own linked records');
      }
      return res.status(404).json({ error: 'Not found' });
    }
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/permits', async (req, res) => {
  try {
    const { permit_no, operator_id, tricycle_id, driver_id, type, routing, issued_date, expiry_date, status, fee, payment_status } = req.body;
    if (!permit_no || !operator_id || !type || !routing || !issued_date || !expiry_date) {
      return res.status(400).json({ error: 'Permit number, operator, type, routing, issue date, and expiry date are required' });
    }
    if (driver_id) {
      const [drivers] = await q('SELECT operator_id FROM drivers WHERE id=?', [driver_id]);
      if (!drivers.length || Number(drivers[0].operator_id) !== Number(operator_id)) {
        return res.status(400).json({ error: 'Select a driver linked to the selected operator' });
      }
    } else {
      const [tricycles] = await q('SELECT operator_id FROM tricycles WHERE id=?', [tricycle_id]);
      if (!tricycles.length || Number(tricycles[0].operator_id) !== Number(operator_id)) {
        return res.status(400).json({ error: 'Select a tricycle registered to the selected operator' });
      }
    }
    const [result] = await q(
      `INSERT INTO permits (permit_no,operator_id,tricycle_id,driver_id,type,routing,issued_date,expiry_date,status,fee,payment_status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [permit_no, operator_id, tricycle_id || null, driver_id || null, type, routing.trim(), issued_date, expiry_date, status || 'pending', fee || 850, payment_status || 'unpaid']
    );
    const [rows] = await q('SELECT * FROM permits WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/permits/:id', async (req, res) => {
  try {
    const { operator_id, tricycle_id, driver_id, type, routing, issued_date, expiry_date, status, fee, payment_status } = req.body;
    if (!routing || !routing.trim()) return res.status(400).json({ error: 'Routing is required' });
    if (driver_id) {
      const [drivers] = await q('SELECT operator_id FROM drivers WHERE id=?', [driver_id]);
      if (!drivers.length || Number(drivers[0].operator_id) !== Number(operator_id)) {
        return res.status(400).json({ error: 'Select a driver linked to the selected operator' });
      }
    } else {
      const [tricycles] = await q('SELECT operator_id FROM tricycles WHERE id=?', [tricycle_id]);
      if (!tricycles.length || Number(tricycles[0].operator_id) !== Number(operator_id)) {
        return res.status(400).json({ error: 'Select a tricycle registered to the selected operator' });
      }
    }
    await q(
      `UPDATE permits SET operator_id=?,tricycle_id=?,driver_id=?,type=?,routing=?,issued_date=?,expiry_date=?,status=?,fee=?,payment_status=?,updated_at=NOW() WHERE id=?`,
      [operator_id, tricycle_id || null, driver_id || null, type, routing.trim(), issued_date, expiry_date, status, fee, payment_status, req.params.id]
    );
    const [rows] = await q('SELECT * FROM permits WHERE id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/permits/:id', async (req, res) => {
  try {
    await q('DELETE FROM permits WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Renew a permit (+1 year)
app.post('/api/permits/:id/renew', async (req, res) => {
  try {
    await q(
      `UPDATE permits
       SET expiry_date = expiry_date + INTERVAL '1 year',
           type = 'renewal',
           status = 'active',
           payment_status = 'unpaid',
           updated_at = NOW()
       WHERE id = ?`,
      [req.params.id]
    );
    await q(
      `INSERT INTO audit_logs (user_id,user_email, action, entity_type, entity_id, description)
       VALUES (?, ?, 'PERMIT_RENEWED','permit',?, 'Permit renewed via portal')`,
      [req.user.id, req.user.email, req.params.id]
    );
    const [rows] = await q('SELECT * FROM permits WHERE id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Refresh permit statuses based on today's date
app.post('/api/permits/refresh-statuses', async (req, res) => {
  try {
    await q(`UPDATE permits SET status='expired' WHERE expiry_date < CURRENT_DATE AND status NOT IN ('expired','pending')`);
    await q(`UPDATE permits SET status='expiring_soon' WHERE expiry_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days' AND status NOT IN ('expired','pending','expiring_soon')`);
    await q(`UPDATE permits SET status='active' WHERE expiry_date > CURRENT_DATE + INTERVAL '30 days' AND status NOT IN ('active','pending')`);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// PAYMENTS
// ============================================================
app.get('/api/payments', async (req, res) => {
  try {
    let scopeSql = '';
    const params = [];
    if (req.user.role === 'operator') {
      const operatorId = await getAccountOperatorId(req.user);
      if (!operatorId) return res.json([]);
      scopeSql = 'WHERE py.operator_id = ? AND py.driver_id IS NULL';
      params.push(operatorId);
    } else if (req.user.role === 'driver' && req.user.driver_id) {
      scopeSql = 'WHERE py.driver_id = ?';
      params.push(req.user.driver_id);
    } else if (req.user.role === 'driver') {
      return res.json([]);
    } else if (req.user.role !== 'admin') {
      scopeSql = 'WHERE 1=0';
    }
    const [rows] = await q(
      `SELECT py.*,
              pm.permit_no,
              CONCAT(o.first_name,' ',o.last_name) AS operator_name
       FROM payments py
       JOIN permits   pm ON pm.id = py.permit_id
       JOIN operators o  ON o.id  = py.operator_id
       ${scopeSql}
       ORDER BY py.payment_date DESC, py.id DESC`
      , params
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/payments', async (req, res) => {
  try {
    const { permit_id, operator_id, amount, method, ewallet_ref, bank_ref, status, payment_date, remarks } = req.body;
    if (!['operator','driver','admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Payment submission is not permitted for this role' });
    }
    const accountOperatorId = ['operator','driver'].includes(req.user.role)
      ? await getAccountOperatorId(req.user)
      : Number(operator_id);
    if (['operator','driver'].includes(req.user.role) && Number(operator_id) !== accountOperatorId) {
      return denyAccess(req, res, 'payment', permit_id, 'Attempted to pay for another operator');
    }
    if (!accountOperatorId) return res.status(400).json({ error: 'An operator is required for this payment' });
    let ownershipSql = 'SELECT id,fee FROM permits WHERE id=? AND operator_id=?';
    const ownershipParams = [permit_id, accountOperatorId];
    if (req.user.role === 'driver') {
      ownershipSql += ' AND driver_id=?';
      ownershipParams.push(req.user.driver_id);
    } else if (req.user.role === 'operator') {
      ownershipSql += ' AND driver_id IS NULL';
    }
    const [ownedPermits] = await q(ownershipSql, ownershipParams);
    if (!ownedPermits.length) {
      return denyAccess(req, res, 'permit', permit_id, 'Attempted payment for a permit outside the operator account');
    }
    if (method === 'gcash') {
      const [gcashRows] = await q(
        `SELECT setting_key,value FROM system_settings
         WHERE setting_key IN ('gcash_enabled','gcash_account_name','gcash_mobile','gcash_instructions','gcash_qr_url')`
      );
      const gcashSettings = Object.fromEntries(gcashRows.map(row => [row.setting_key, row.value]));
      if (gcashSettings.gcash_enabled !== 'true') {
        return res.status(400).json({ error: 'GCash payments are currently disabled' });
      }
    }
    const paymentAmount = Number(ownedPermits[0].fee);
    const year = new Date().getFullYear();
    const [[{ cnt }]] = await q('SELECT COUNT(*) AS cnt FROM payments WHERE YEAR(created_at)=?', [year]);
    const refNo  = `PAY-${year}-${String(Number(cnt) + 1).padStart(3, '0')}`;
    const orNum  = method === 'cash' ? `OR-${year}-${String(Number(cnt) + 1).padStart(5, '0')}` : null;
    const paymentStatus = ['operator','driver'].includes(req.user.role)
      ? 'pending'
      : ['pending','paid','failed','verified'].includes(status) ? status : 'paid';
    const [result] = await q(
      `INSERT INTO payments (reference_no,or_number,permit_id,operator_id,driver_id,amount,method,ewallet_ref,bank_ref,status,payment_date,remarks)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [refNo, orNum, permit_id, accountOperatorId, req.user.role === 'driver' ? req.user.driver_id : null, paymentAmount, method, ewallet_ref || null, bank_ref || null, paymentStatus, payment_date || new Date().toISOString().split('T')[0], remarks || null]
    );
    if (['paid','verified'].includes(paymentStatus)) {
      await q('UPDATE permits SET payment_status=? WHERE id=?', ['paid', permit_id]);
    } else if (paymentStatus === 'pending') {
      await q('UPDATE permits SET payment_status=? WHERE id=?', ['pending', permit_id]);
    }
    const [rows] = await q('SELECT * FROM payments WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/payments/:id/callback', async (req, res) => {
  try {
    const [[pay]] = await q('SELECT * FROM payments WHERE id=?', [req.params.id]);
    if (!pay) return res.status(404).json({ error: 'Payment not found' });
    if (req.user.role === 'operator' && Number(pay.operator_id) !== Number(req.user.operator_id)) {
      await audit(req, 'ACCESS_DENIED', 'payment', pay.id, 'Callback attempted for another operator');
      return res.status(403).json({ error: 'Payment ownership mismatch' });
    }
    const status = ['pending','paid','failed','verified'].includes(req.body.status) ? req.body.status : null;
    if (!status) return res.status(400).json({ error: 'Invalid payment status' });
    await q('UPDATE payments SET status=?, ewallet_ref=COALESCE(?,ewallet_ref), remarks=COALESCE(?,remarks) WHERE id=?',
      [status, req.body.reference || null, req.body.remarks || null, req.params.id]);
    await q('UPDATE permits SET payment_status=? WHERE id=?', [status === 'pending' ? 'pending' : status === 'failed' ? 'unpaid' : 'paid', pay.permit_id]);
    await audit(req, 'PAYMENT_STATUS_UPDATED', 'payment', pay.id, `Payment callback status: ${status}`);
    res.json({ success: true, status });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/payments/:id/confirm', async (req, res) => {
  try {
    const [[pay]] = await q('SELECT * FROM payments WHERE id=?', [req.params.id]);
    if (!pay) return res.status(404).json({ error: 'Not found' });
    await q('UPDATE payments SET status=? WHERE id=?', ['verified', req.params.id]);
    await q('UPDATE permits SET payment_status=? WHERE id=?', ['paid', pay.permit_id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/payments/:id', async (req, res) => {
  try {
    await q('DELETE FROM payments WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// SMS LOGS
// ============================================================
app.get('/api/sms', async (req, res) => {
  try {
    if (req.user.role === 'driver') {
      return denyAccess(req, res, 'sms', null, 'Driver attempted to access operator SMS history');
    }
    let scopeSql = '';
    const params = [];
    if (req.user.role === 'operator' && req.user.operator_id) {
      scopeSql = 'WHERE operator_id = ?';
      params.push(req.user.operator_id);
    } else if (req.user.role !== 'admin') {
      scopeSql = 'WHERE 1=0';
    }
    const [rows] = await q(`SELECT * FROM sms_logs ${scopeSql} ORDER BY created_at DESC`, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sms', async (req, res) => {
  try {
    const { recipient, phone, message, type, status, operator_id, permit_no, scheduled_at } = req.body;
    if (!/^09\d{9}$/.test(phone || '')) return res.status(400).json({ error: 'A valid registered PH mobile number is required' });
    if (!message || !recipient) return res.status(400).json({ error: 'Recipient and message are required' });
    const delivery = scheduled_at ? { status: 'scheduled', errorMsg: null } : await sendSmsProvider(phone, message);
    const finalStatus = delivery.status;
    const sentAt = (!scheduled_at && finalStatus === 'sent') ? new Date().toISOString().slice(0,19).replace('T',' ') : null;
    const [result] = await q(
      `INSERT INTO sms_logs (recipient,phone,message,type,status,operator_id,permit_no,scheduled_at,sent_at,error_msg)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [recipient, phone, message, type, finalStatus, operator_id || null, permit_no || null, scheduled_at || null, sentAt, delivery.errorMsg]
    );
    const [rows] = await q('SELECT * FROM sms_logs WHERE id=?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/sms/:id/resend', async (req, res) => {
  try {
    const [[log]] = await q('SELECT * FROM sms_logs WHERE id=?', [req.params.id]);
    if (!log) return res.status(404).json({ error: 'SMS log not found' });
    const delivery = await sendSmsProvider(log.phone, log.message);
    const now = new Date().toISOString().slice(0,19).replace('T',' ');
    await q(
      'UPDATE sms_logs SET status=?,sent_at=?,error_msg=? WHERE id=?',
      [delivery.status, delivery.status === 'sent' ? now : null, delivery.errorMsg, req.params.id]
    );
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// REPORTS / DASHBOARD STATS
// ============================================================
app.get('/api/stats', async (req, res) => {
  try {
    const [[ops]]     = await q('SELECT COUNT(*) AS cnt FROM operators');
    const [[drvs]]    = await q('SELECT COUNT(*) AS cnt FROM drivers');
    const [[perms]]   = await q('SELECT COUNT(*) AS cnt FROM permits');
    const [[active]]  = await q("SELECT COUNT(*) AS cnt FROM permits WHERE status='active'");
    const [[expiring]]= await q("SELECT COUNT(*) AS cnt FROM permits WHERE status='expiring_soon'");
    const [[expired]] = await q("SELECT COUNT(*) AS cnt FROM permits WHERE status='expired'");
    const [[rev]]     = await q("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE status IN ('paid','verified')");
    const [[pending]] = await q("SELECT COUNT(*) AS cnt FROM payments WHERE status='pending'");
    res.json({
      totalOperators:  ops.cnt,
      totalDrivers:    drvs.cnt,
      totalPermits:    perms.cnt,
      activePermits:   active.cnt,
      expiringSoon:    expiring.cnt,
      expired:         expired.cnt,
      totalRevenue:    Number(rev.total),
      pendingPayments: pending.cnt,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/reports/monthly-permits', async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT TO_CHAR(issued_date,'Mon') AS month,
              EXTRACT(MONTH FROM issued_date) AS month_num,
              EXTRACT(YEAR FROM issued_date) AS year,
              COUNT(*) AS count
       FROM permits
       WHERE issued_date >= CURRENT_DATE - INTERVAL '6 months'
       GROUP BY EXTRACT(YEAR FROM issued_date), EXTRACT(MONTH FROM issued_date), TO_CHAR(issued_date,'Mon')
       ORDER BY EXTRACT(YEAR FROM issued_date) ASC, EXTRACT(MONTH FROM issued_date) ASC`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/reports/monthly-revenue', async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT TO_CHAR(payment_date,'Mon') AS month,
              EXTRACT(MONTH FROM payment_date) AS month_num,
              EXTRACT(YEAR FROM payment_date) AS year,
              SUM(amount) AS revenue
       FROM payments
       WHERE status IN ('paid','verified')
         AND payment_date >= CURRENT_DATE - INTERVAL '6 months'
       GROUP BY EXTRACT(YEAR FROM payment_date), EXTRACT(MONTH FROM payment_date), TO_CHAR(payment_date,'Mon')
       ORDER BY EXTRACT(YEAR FROM payment_date) ASC, EXTRACT(MONTH FROM payment_date) ASC`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/reports/revenue-by-method', async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT method, SUM(amount) AS total
       FROM payments WHERE status IN ('paid','verified')
       GROUP BY method`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/reports/barangay-breakdown', async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT
         SPLIT_PART(REPLACE(o.address,'Brgy. ',''), ',', 1) AS barangay,
         COUNT(DISTINCT o.id)                                           AS operators,
         COUNT(DISTINCT CASE WHEN p.status='active' THEN p.id END)     AS active_permits,
         COUNT(DISTINCT CASE WHEN p.status='expired' THEN p.id END)    AS expired_permits,
         COALESCE(SUM(CASE WHEN py.status IN ('paid','verified') THEN py.amount END),0) AS revenue
       FROM operators o
       LEFT JOIN permits  p  ON p.operator_id  = o.id
       LEFT JOIN payments py ON py.operator_id = o.id
       GROUP BY barangay
       ORDER BY operators DESC`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/reports/top-operators', async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT CONCAT(o.first_name,' ',o.last_name) AS name,
              SUM(py.amount) AS total
       FROM payments py
       JOIN operators o ON o.id = py.operator_id
       WHERE py.status IN ('paid','verified')
       GROUP BY o.id
       ORDER BY total DESC
       LIMIT 5`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// SETTINGS
// ============================================================
app.get('/api/payment-methods/gcash', async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT setting_key,value FROM system_settings
       WHERE setting_key IN ('gcash_enabled','gcash_account_name','gcash_mobile','gcash_instructions','gcash_qr_url')`
    );
    const settings = Object.fromEntries(rows.map(row => [row.setting_key, row.value]));
    res.json({
      enabled: settings.gcash_enabled === 'true',
      accountName: settings.gcash_account_name || '',
      mobile: settings.gcash_mobile || '',
      instructions: settings.gcash_instructions || '',
      qrUrl: settings.gcash_qr_url || '',
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/settings', async (req, res) => {
  try {
    const [rows] = await q('SELECT setting_key, value FROM system_settings');
    const obj = {};
    rows.forEach(r => { obj[r.setting_key] = r.value; });
    res.json(obj);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/settings', async (req, res) => {
  try {
    const entries = Object.entries(req.body);
    for (const [key, value] of entries) {
      await q(
        `INSERT INTO system_settings (setting_key, value) VALUES (?,?)
         ON CONFLICT (setting_key) DO UPDATE SET value=EXCLUDED.value, updated_at=NOW()`,
        [key, value]
      );
    }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// ADMIN NOTIFICATIONS
// ============================================================
app.get('/api/notifications', requireAdmin, async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT n.*, p.permit_no
       FROM notifications n
       LEFT JOIN permits p ON p.id=n.permit_id
       WHERE n.recipient_role='admin'
       ORDER BY n.created_at DESC
       LIMIT 100`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/notifications/:id/read', requireAdmin, async (req, res) => {
  try {
    await q('UPDATE notifications SET read_at=NOW() WHERE id=? AND recipient_role=?', [req.params.id, 'admin']);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/fee-schedule', async (req, res) => {
  try {
    const [rows] = await q(
      `SELECT * FROM fee_schedule
       WHERE effective_dt = (SELECT MAX(effective_dt) FROM fee_schedule fs2 WHERE fs2.fee_type = fee_schedule.fee_type)
       ORDER BY fee_type ASC`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/fee-schedule', async (req, res) => {
  try {
    const { operator_permit, driver_permit, penalty, sticker } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const fees = [
      ['operator_permit','Tricycle Operator Permit Fee', operator_permit],
      ['driver_permit',  'Tricycle Driver Permit Fee',   driver_permit],
      ['penalty',        'Late Renewal Penalty Fee',     penalty],
      ['sticker',        'Sticker Replacement Fee',      sticker],
    ];
    for (const [type, label, amount] of fees) {
      await q(
        `INSERT INTO fee_schedule (fee_type,label,amount,effective_dt) VALUES (?,?,?,?)
         ON CONFLICT (fee_type,effective_dt) DO UPDATE SET amount=EXCLUDED.amount`,
        [type, label, amount, today]
      );
    }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// AUDIT LOGS
// ============================================================
app.get('/api/audit-logs', async (req, res) => {
  try {
    const [rows] = await q(
      'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50'
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
// AUTH  (simple credential check — no JWT for prototype)
// ============================================================
app.post('/api/auth/register', async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      role, firstName, lastName, middleName, address, phone, email, birthDate, password,
      referenceNo, licenseExpiry, operatorEmail, routing, bodyNo, make, model, year,
    } = req.body;
    if (!['operator','driver'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    if (![firstName,lastName,address,phone,email,birthDate,password].every(value => typeof value === 'string' && value.trim())) {
      return res.status(400).json({ error: 'Name, address, phone, email, birth date, and password are required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || !/^09\d{9}$/.test(phone)) {
      return res.status(400).json({ error: 'Enter a valid email and PH mobile number, and use a password of at least 8 characters' });
    }
    if (!referenceNo || !routing || (role === 'driver' && (!licenseExpiry || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(operatorEmail || '')))) {
      return res.status(400).json({ error: role === 'driver'
        ? 'License number, expiry date, linked operator email, and routing are required'
        : 'Plate number and routing are required' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    await client.query('BEGIN');
    let operatorId = null;
    let driverId = null;
    let tricycleId = null;
    if (role === 'operator') {
      if (!referenceNo || !birthDate) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Plate number and date of birth are required for operator registration' });
      }
      const { rows: existingOperators } = await client.query(
        'SELECT id,first_name,last_name,phone,birth_date FROM operators WHERE lower(email)=lower($1) FOR UPDATE',
        [normalizedEmail]
      );
      if (existingOperators.length) {
        const existing = existingOperators[0];
        const identityMatches =
          existing.first_name.toLowerCase() === firstName.trim().toLowerCase() &&
          existing.last_name.toLowerCase() === lastName.trim().toLowerCase() &&
          existing.phone === phone &&
          String(existing.birth_date).slice(0, 10) === birthDate;
        if (!identityMatches) {
          await client.query('ROLLBACK');
          return res.status(409).json({ error: 'An operator profile already uses this email. Contact BPLD to link your account.' });
        }
        operatorId = existing.id;
      } else {
        const { rows: operatorRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM operators');
        const operatorNo = `OP-${new Date().getFullYear()}-${String(Number(operatorRows[0].cnt)+1).padStart(3,'0')}`;
        const { rows: createdOperator } = await client.query(
          `INSERT INTO operators (operator_no,first_name,last_name,middle_name,email,phone,address,birth_date,status,registered_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',CURRENT_DATE) RETURNING id`,
          [operatorNo, firstName.trim(), lastName.trim(), middleName || null, normalizedEmail, phone, address, birthDate]
        );
        operatorId = createdOperator[0].id;
      }
      const { rows: existingTricycles } = await client.query(
        'SELECT id,operator_id FROM tricycles WHERE lower(plate_no)=lower($1) FOR UPDATE',
        [referenceNo.trim()]
      );
      if (existingTricycles.length) {
        if (Number(existingTricycles[0].operator_id) !== Number(operatorId)) {
          await client.query('ROLLBACK');
          return res.status(409).json({ error: 'This plate number is already registered to another operator' });
        }
        tricycleId = existingTricycles[0].id;
      } else {
        const modelYear = Number(year || new Date().getFullYear());
        if (!Number.isInteger(modelYear) || modelYear < 1900 || modelYear > new Date().getFullYear() + 1) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Enter a valid tricycle model year' });
        }
        const { rows: createdTricycle } = await client.query(
          `INSERT INTO tricycles (plate_no,body_no,make,model,year,operator_id,status)
           VALUES ($1,$2,$3,$4,$5,$6,'active') RETURNING id`,
          [referenceNo.trim(), bodyNo?.trim() || `BODY-${referenceNo.trim()}`, make?.trim() || 'Pending', model?.trim() || 'Pending', modelYear, operatorId]
        );
        tricycleId = createdTricycle[0].id;
      }
    } else {
      if (!referenceNo || !licenseExpiry || !operatorEmail) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'License number, license expiry, and linked operator email are required for driver registration' });
      }
      const { rows: operators } = await client.query(
        `SELECT id FROM operators WHERE lower(email)=lower($1) AND status='active'`,
        [operatorEmail.trim()]
      );
      if (!operators.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'No active operator found with that email. Ask your operator to register first.' });
      }
      operatorId = operators[0].id;
      const { rows: existingDrivers } = await client.query(
        'SELECT id,operator_id,first_name,last_name,phone,license_no,license_expiry FROM drivers WHERE lower(email)=lower($1) FOR UPDATE',
        [normalizedEmail]
      );
      if (existingDrivers.length) {
        const existing = existingDrivers[0];
        const identityMatches =
          Number(existing.operator_id) === Number(operatorId) &&
          existing.first_name.toLowerCase() === firstName.trim().toLowerCase() &&
          existing.last_name.toLowerCase() === lastName.trim().toLowerCase() &&
          existing.phone === phone &&
          existing.license_no === referenceNo &&
          String(existing.license_expiry).slice(0, 10) === licenseExpiry;
        if (!identityMatches) {
          await client.query('ROLLBACK');
          return res.status(409).json({ error: 'A driver profile already uses this email. Contact BPLD to link your account.' });
        }
        driverId = existing.id;
      } else {
        const { rows: driverCount } = await client.query('SELECT COUNT(*)::int AS cnt FROM drivers');
        const driverNo = `DR-${new Date().getFullYear()}-${String(Number(driverCount[0].cnt)+1).padStart(3,'0')}`;
        const { rows: createdDriver } = await client.query(
          `INSERT INTO drivers (driver_no,first_name,last_name,middle_name,email,phone,address,license_no,license_expiry,operator_id,status,registered_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active',CURRENT_DATE) RETURNING id`,
          [driverNo, firstName.trim(), lastName.trim(), middleName || null, normalizedEmail, phone, address, referenceNo, licenseExpiry, operatorId]
        );
        driverId = createdDriver[0].id;
      }
    }
    const { rows: createdUser } = await client.query(
      `INSERT INTO users (name,email,password_hash,role,operator_id,driver_id,status)
       VALUES ($1,$2,$3,$4,$5,$6,'active') RETURNING id`,
      [`${firstName.trim()} ${lastName.trim()}`, normalizedEmail, passwordHash, role, role === 'operator' ? operatorId : null, driverId]
    );
    const { rows: permitCount } = await client.query('SELECT COUNT(*)::int AS cnt FROM permits');
    const permitNo = `TP-${new Date().getFullYear()}-${String(Number(permitCount[0].cnt)+1).padStart(3,'0')}`;
    const { rows: feeRows } = await client.query(
      `SELECT amount FROM fee_schedule WHERE fee_type=$1 ORDER BY effective_dt DESC LIMIT 1`,
      [role === 'operator' ? 'operator_permit' : 'driver_permit']
    );
    const permitFee = feeRows.length ? Number(feeRows[0].amount) : role === 'operator' ? 850 : 450;
    const { rows: createdPermit } = await client.query(
      `INSERT INTO permits (permit_no,operator_id,tricycle_id,driver_id,type,routing,issued_date,expiry_date,status,fee,payment_status)
       VALUES ($1,$2,$3,$4,'new',$5,CURRENT_DATE,CURRENT_DATE + INTERVAL '1 year','pending',$6,'unpaid') RETURNING id`,
      [permitNo, operatorId, tricycleId, role === 'driver' ? driverId : null, routing.trim(), permitFee]
    );
    await client.query(
      `INSERT INTO notifications (recipient_role,title,message,type,permit_id,application_user_id)
       VALUES ('admin',$1,$2,'permit_application',$3,$4)`,
      [
        'New permit application',
        `${firstName.trim()} ${lastName.trim()} submitted a ${role} permit application.`,
        createdPermit[0].id,
        createdUser[0].id,
      ]
    );
    await client.query('COMMIT');
    await audit({ user: { id: createdUser[0].id, email: normalizedEmail }, ip: req.ip }, 'REGISTRATION_SUBMITTED', role, createdUser[0].id, 'Public portal registration submitted');
    res.status(201).json({ success: true, message: 'Registration and permit application submitted successfully', permit_id: createdPermit[0].id });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    if (e.code === '23505') return res.status(409).json({ error: 'Email, license, or registration number already exists' });
    console.error('Registration failed:', e);
    res.status(500).json({ error: 'Registration could not be completed' });
  } finally {
    client.release();
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const [rows] = await q(
      `SELECT u.id,u.name,u.email,u.password_hash,u.role,
              COALESCE(u.operator_id,o.id,d.operator_id) AS operator_id,
              COALESCE(u.driver_id,d.id) AS driver_id
       FROM users u
       LEFT JOIN operators o ON lower(o.email)=lower(u.email)
       LEFT JOIN drivers d ON d.id=COALESCE(u.driver_id,(SELECT dx.id FROM drivers dx WHERE lower(dx.email)=lower(u.email) LIMIT 1))
       WHERE lower(u.email)=lower(?) AND u.status=?`,
      [email, 'active']
    );
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, rows[0].password_hash);
    if (!valid) {
      await audit({ user: rows[0], ip: req.ip }, 'LOGIN_FAILED', 'user', rows[0].id, 'Invalid password');
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    await q('UPDATE users SET last_login_at=NOW() WHERE id=?', [rows[0].id]);
    const user = {
      id: rows[0].id,
      name: rows[0].name,
      email: rows[0].email,
      role: rows[0].role,
      operator_id: rows[0].operator_id,
      driver_id: rows[0].driver_id,
    };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
    await audit({ user, ip: req.ip }, 'LOGIN_SUCCESS', 'user', user.id, 'User logged in');
    res.json({ user, token });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/auth/google', (req, res) => {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return redirectGoogleError(res, 'Google sign-in is not configured.');
  }

  const state = randomBytes(32).toString('hex');
  googleOauthStates.set(state, Date.now() + 10 * 60 * 1000);

  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get('/api/auth/google/callback', async (req, res) => {
  try {
    const state = String(req.query.state || '');
    const expiresAt = googleOauthStates.get(state);
    googleOauthStates.delete(state);

    if (!expiresAt || expiresAt < Date.now()) {
      return redirectGoogleError(res, 'Google sign-in request expired. Please try again.');
    }
    if (req.query.error) {
      return redirectGoogleError(res, 'Google sign-in was cancelled or failed.');
    }
    if (!req.query.code) {
      return redirectGoogleError(res, 'Google did not return an authorization code.');
    }

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code),
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });
    const tokenBody = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenBody.id_token) {
      return redirectGoogleError(res, 'Google sign-in could not be verified.');
    }

    const profileResponse = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokenBody.id_token)}`,
    );
    const profile = await profileResponse.json();
    if (
      !profileResponse.ok
      || profile.aud !== GOOGLE_CLIENT_ID
      || !['accounts.google.com', 'https://accounts.google.com'].includes(profile.iss)
      || String(profile.email_verified).toLowerCase() !== 'true'
      || !profile.email
    ) {
      return redirectGoogleError(res, 'Google account verification failed.');
    }

    const [rows] = await q(
      `SELECT u.id,u.name,u.email,u.role,
              COALESCE(u.operator_id,o.id,d.operator_id) AS operator_id,
              COALESCE(u.driver_id,d.id) AS driver_id
       FROM users u
       LEFT JOIN operators o ON lower(o.email)=lower(u.email)
       LEFT JOIN drivers d ON d.id=COALESCE(u.driver_id,(SELECT dx.id FROM drivers dx WHERE lower(dx.email)=lower(u.email) LIMIT 1))
       WHERE lower(u.email)=lower(?) AND u.status=?`,
      [profile.email, 'active'],
    );
    if (!rows.length) {
      return redirectGoogleError(res, 'No active account was found for this Google email. Register first.');
    }

    const user = {
      id: rows[0].id,
      name: rows[0].name,
      email: rows[0].email,
      role: rows[0].role,
      operator_id: rows[0].operator_id,
      driver_id: rows[0].driver_id,
    };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
    const googleSession = jwt.sign({ user, token }, JWT_SECRET, { expiresIn: '5m' });

    await audit({ user, ip: req.ip }, 'LOGIN_SUCCESS', 'user', user.id, 'User logged in with Google');
    res.cookie('triportal_google_session', googleSession, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 5 * 60 * 1000,
      path: '/api/auth/google/session',
    });
    res.redirect(GOOGLE_FRONTEND_CALLBACK_URI);
  } catch (error) {
    console.error('Google OAuth callback failed:', error);
    redirectGoogleError(res, 'Google sign-in could not be completed.');
  }
});

app.get('/api/auth/google/session', (req, res) => {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)triportal_google_session=([^;]+)/);
  if (!match) return res.status(401).json({ error: 'Google sign-in session expired.' });

  try {
    const session = jwt.verify(decodeURIComponent(match[1]), JWT_SECRET);
    res.clearCookie('triportal_google_session', { path: '/api/auth/google/session' });
    res.json({ user: session.user, token: session.token });
  } catch {
    res.clearCookie('triportal_google_session', { path: '/api/auth/google/session' });
    res.status(401).json({ error: 'Google sign-in session expired.' });
  }
});

// ── start ──────────────────────────────────────────────────
const isDirectRun = process.argv[1]
  && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  app.listen(PORT, () => {
    console.log(`TRIPORTAL Supabase API running on port ${PORT}`);
  });
}

export default app;
