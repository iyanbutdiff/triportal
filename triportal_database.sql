-- ============================================================
--  TRIPORTAL — Naujan Municipal BPLD
--  Tricycle Permit Management System
--  MySQL Database Schema + Seed Data
--  Municipality of Naujan, Oriental Mindoro
--  Generated: 2026-12-01
--  Charset : utf8mb4 | Engine: InnoDB
-- ============================================================

CREATE DATABASE IF NOT EXISTS triportal_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE triportal_db;

-- ============================================================
-- TABLE 1 — users  (BPLD admin and staff accounts)
-- ============================================================
CREATE TABLE users (
  id            INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name          VARCHAR(150)    NOT NULL,
  email         VARCHAR(191)    NOT NULL,
  password_hash VARCHAR(255)    NOT NULL        COMMENT 'bcrypt hash',
  role          ENUM('admin','staff','operator','driver') NOT NULL DEFAULT 'staff',
  operator_id   INT UNSIGNED    NULL,
  driver_id     INT UNSIGNED    NULL,
  position      VARCHAR(100)    NULL,
  department    VARCHAR(150)    NULL            DEFAULT 'Business Permit and License Division',
  phone         VARCHAR(20)     NULL,
  status        ENUM('active','inactive')       NOT NULL DEFAULT 'active',
  last_login_at DATETIME        NULL,
  created_at    DATETIME        NOT NULL        DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY   (id),
  UNIQUE KEY    uq_users_email  (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='BPLD portal admin and staff accounts';

-- ============================================================
-- TABLE 2 — operators  (tricycle franchise holders)
-- ============================================================
CREATE TABLE operators (
  id            INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  operator_no   VARCHAR(20)     NOT NULL        COMMENT 'e.g. OP-2024-001',
  first_name    VARCHAR(80)     NOT NULL,
  last_name     VARCHAR(80)     NOT NULL,
  middle_name   VARCHAR(80)     NULL,
  email         VARCHAR(191)    NULL,
  phone         VARCHAR(20)     NOT NULL,
  address       VARCHAR(255)    NOT NULL        COMMENT 'Barangay address in Naujan',
  birth_date    DATE            NOT NULL,
  status        ENUM('active','inactive')       NOT NULL DEFAULT 'active',
  registered_at DATE            NOT NULL,
  created_by    INT UNSIGNED    NULL            COMMENT 'FK to users.id',
  created_at    DATETIME        NOT NULL        DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY   (id),
  UNIQUE KEY    uq_operators_no     (operator_no),
  UNIQUE KEY    uq_operators_email  (email),
  KEY           idx_operators_status    (status),
  KEY           idx_operators_last_name (last_name),
  CONSTRAINT fk_operators_created_by
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Registered tricycle operators';

-- ============================================================
-- TABLE 3 — drivers  (accredited tricycle drivers)
-- ============================================================
CREATE TABLE drivers (
  id              INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  driver_no       VARCHAR(20)   NOT NULL        COMMENT 'e.g. DR-2024-001',
  first_name      VARCHAR(80)   NOT NULL,
  last_name       VARCHAR(80)   NOT NULL,
  middle_name     VARCHAR(80)   NULL,
  email           VARCHAR(191)  NULL,
  phone           VARCHAR(20)   NOT NULL,
  address         VARCHAR(255)  NOT NULL,
  license_no      VARCHAR(30)   NOT NULL        COMMENT 'LTO license number',
  license_expiry  DATE          NOT NULL,
  operator_id     INT UNSIGNED  NOT NULL        COMMENT 'FK to operators.id',
  status          ENUM('active','inactive')     NOT NULL DEFAULT 'active',
  registered_at   DATE          NOT NULL,
  created_by      INT UNSIGNED  NULL,
  created_at      DATETIME      NOT NULL        DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME      NOT NULL        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY     (id),
  UNIQUE KEY      uq_drivers_no          (driver_no),
  UNIQUE KEY      uq_drivers_license     (license_no),
  KEY             idx_drivers_operator   (operator_id),
  KEY             idx_drivers_status     (status),
  KEY             idx_drivers_lic_expiry (license_expiry),
  CONSTRAINT fk_drivers_operator
    FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE RESTRICT,
  CONSTRAINT fk_drivers_created_by
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Accredited tricycle drivers linked to operators';

-- ============================================================
-- TABLE 4 — tricycles  (registered motor vehicles)
-- ============================================================
CREATE TABLE tricycles (
  id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  plate_no    VARCHAR(20)   NOT NULL,
  body_no     VARCHAR(20)   NOT NULL,
  make        VARCHAR(60)   NOT NULL            COMMENT 'Brand e.g. Honda, Yamaha',
  model       VARCHAR(80)   NOT NULL,
  year        YEAR          NOT NULL,
  operator_id INT UNSIGNED  NOT NULL,
  status      ENUM('active','inactive')         NOT NULL DEFAULT 'active',
  created_at  DATETIME      NOT NULL            DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME      NOT NULL            DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY  uq_tricycles_plate  (plate_no),
  UNIQUE KEY  uq_tricycles_body   (body_no),
  KEY         idx_tricycles_op    (operator_id),
  CONSTRAINT fk_tricycles_operator
    FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Tricycle units registered under operators';

-- ============================================================
-- TABLE 5 — permits  (franchise / operator permits)
-- ============================================================
CREATE TABLE permits (
  id             INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  permit_no      VARCHAR(20)    NOT NULL        COMMENT 'e.g. TP-2024-001',
  operator_id    INT UNSIGNED   NOT NULL,
  tricycle_id    INT UNSIGNED   NOT NULL,
  type           ENUM('new','renewal')           NOT NULL DEFAULT 'new',
  issued_date    DATE           NOT NULL,
  expiry_date    DATE           NOT NULL,
  status         ENUM('active','expiring_soon','expired','pending')
                                                NOT NULL DEFAULT 'pending',
  fee            DECIMAL(10,2)  NOT NULL        DEFAULT 850.00,
  payment_status ENUM('paid','pending','unpaid') NOT NULL DEFAULT 'unpaid',
  issued_by      INT UNSIGNED   NULL            COMMENT 'FK to users.id',
  remarks        TEXT           NULL,
  created_at     DATETIME       NOT NULL        DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME       NOT NULL        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY    (id),
  UNIQUE KEY     uq_permits_no          (permit_no),
  KEY            idx_permits_operator   (operator_id),
  KEY            idx_permits_tricycle   (tricycle_id),
  KEY            idx_permits_status     (status),
  KEY            idx_permits_expiry     (expiry_date),
  KEY            idx_permits_pay_status (payment_status),
  CONSTRAINT fk_permits_operator
    FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE RESTRICT,
  CONSTRAINT fk_permits_tricycle
    FOREIGN KEY (tricycle_id) REFERENCES tricycles (id) ON DELETE RESTRICT,
  CONSTRAINT fk_permits_issued_by
    FOREIGN KEY (issued_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Tricycle operator permits issued by BPLD';

-- ============================================================
-- TABLE 6 — payments  (fee collection records)
-- ============================================================
CREATE TABLE payments (
  id             INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  reference_no   VARCHAR(30)    NOT NULL        COMMENT 'e.g. PAY-2024-001',
  or_number      VARCHAR(30)    NULL            COMMENT 'Official Receipt number for cash payments',
  permit_id      INT UNSIGNED   NOT NULL,
  operator_id    INT UNSIGNED   NOT NULL,
  amount         DECIMAL(10,2)  NOT NULL,
  method         ENUM('gcash','maya','cash','bank') NOT NULL,
  ewallet_ref    VARCHAR(60)    NULL            COMMENT 'GCash / Maya transaction reference number',
  bank_ref       VARCHAR(60)    NULL            COMMENT 'Bank transfer reference number',
  status         ENUM('confirmed','pending','failed') NOT NULL DEFAULT 'pending',
  payment_date   DATE           NOT NULL,
  processed_by   INT UNSIGNED   NULL,
  remarks        TEXT           NULL,
  created_at     DATETIME       NOT NULL        DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME       NOT NULL        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY    (id),
  UNIQUE KEY     uq_payments_ref       (reference_no),
  KEY            idx_payments_permit   (permit_id),
  KEY            idx_payments_operator (operator_id),
  KEY            idx_payments_status   (status),
  KEY            idx_payments_date     (payment_date),
  KEY            idx_payments_method   (method),
  CONSTRAINT fk_payments_permit
    FOREIGN KEY (permit_id) REFERENCES permits (id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_operator
    FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_processed_by
    FOREIGN KEY (processed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Permit fee payment and collection records';

-- ============================================================
-- TABLE 7 — sms_logs  (outbound SMS notification history)
-- ============================================================
CREATE TABLE sms_logs (
  id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  recipient     VARCHAR(150)  NOT NULL,
  phone         VARCHAR(20)   NOT NULL,
  message       TEXT          NOT NULL,
  type          ENUM('expiry_reminder','renewal_notice','payment_confirmation','custom')
                              NOT NULL,
  status        ENUM('sent','failed','pending','scheduled') NOT NULL DEFAULT 'pending',
  operator_id   INT UNSIGNED  NULL,
  permit_no     VARCHAR(20)   NULL,
  scheduled_at  DATETIME      NULL            COMMENT 'NULL means send immediately',
  sent_at       DATETIME      NULL,
  error_msg     VARCHAR(255)  NULL            COMMENT 'Delivery failure reason if status=failed',
  sent_by       INT UNSIGNED  NULL,
  created_at    DATETIME      NOT NULL        DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY   (id),
  KEY           idx_sms_status    (status),
  KEY           idx_sms_operator  (operator_id),
  KEY           idx_sms_type      (type),
  KEY           idx_sms_sent_at   (sent_at),
  CONSTRAINT fk_sms_operator
    FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE SET NULL,
  CONSTRAINT fk_sms_sent_by
    FOREIGN KEY (sent_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Outbound SMS notification log';

CREATE TABLE sms_templates (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(80) NOT NULL,
  type        ENUM('expiry_reminder','renewal_notice','payment_confirmation','custom') NOT NULL,
  message     TEXT NOT NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1,
  updated_by  INT UNSIGNED NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sms_template_type (type),
  CONSTRAINT fk_sms_template_user FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Reviewed and editable SMS reminder templates';

-- ============================================================
-- TABLE 8 — audit_logs  (admin action trail)
-- ============================================================
CREATE TABLE audit_logs (
  id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED  NULL,
  user_email   VARCHAR(191)  NOT NULL,
  action       VARCHAR(100)  NOT NULL   COMMENT 'e.g. PERMIT_RENEWED, PAYMENT_CONFIRMED',
  entity_type  VARCHAR(60)   NULL       COMMENT 'e.g. permit, operator, payment',
  entity_id    INT UNSIGNED  NULL,
  description  TEXT          NULL,
  ip_address   VARCHAR(45)   NULL       COMMENT 'IPv4 or IPv6',
  created_at   DATETIME      NOT NULL   DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY  (id),
  KEY          idx_audit_user    (user_id),
  KEY          idx_audit_action  (action),
  KEY          idx_audit_entity  (entity_type, entity_id),
  KEY          idx_audit_created (created_at),
  CONSTRAINT fk_audit_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Admin action audit trail for compliance';

-- ============================================================
-- TABLE 9 — fee_schedule  (configurable permit fees)
-- ============================================================
CREATE TABLE fee_schedule (
  id            INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  fee_type      VARCHAR(60)    NOT NULL   COMMENT 'e.g. operator_permit, penalty',
  label         VARCHAR(120)   NOT NULL,
  amount        DECIMAL(10,2)  NOT NULL,
  effective_dt  DATE           NOT NULL,
  created_by    INT UNSIGNED   NULL,
  created_at    DATETIME       NOT NULL   DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY   (id),
  UNIQUE KEY    uq_fee_type_date (fee_type, effective_dt),
  CONSTRAINT fk_fee_created_by
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Configurable permit fee schedule managed by admin';

-- ============================================================
-- TABLE 10 — system_settings  (key-value portal config)
-- ============================================================
CREATE TABLE system_settings (
  id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  setting_key  VARCHAR(80)   NOT NULL,
  value        TEXT          NULL,
  description  VARCHAR(255)  NULL,
  updated_by   INT UNSIGNED  NULL,
  updated_at   DATETIME      NOT NULL  DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY  (id),
  UNIQUE KEY   uq_setting_key (setting_key),
  CONSTRAINT fk_settings_updated_by
    FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Portal configuration stored as key-value pairs';

-- ============================================================
-- VIEWS
-- ============================================================

-- Full permit details with operator and vehicle
CREATE OR REPLACE VIEW vw_permits_full AS
SELECT
  p.id,
  p.permit_no,
  p.type,
  p.issued_date,
  p.expiry_date,
  p.status,
  p.fee,
  p.payment_status,
  DATEDIFF(p.expiry_date, CURDATE())          AS days_until_expiry,
  o.id                                         AS operator_id,
  o.operator_no,
  CONCAT(o.first_name,' ',o.last_name)         AS operator_name,
  o.phone                                      AS operator_phone,
  o.address                                    AS operator_address,
  t.id                                         AS tricycle_id,
  t.plate_no,
  t.body_no,
  t.make,
  t.model,
  t.year
FROM permits p
JOIN operators  o ON o.id = p.operator_id
JOIN tricycles  t ON t.id = p.tricycle_id;

-- Permits expiring within the next 30 days
CREATE OR REPLACE VIEW vw_expiring_permits AS
SELECT *
FROM vw_permits_full
WHERE status IN ('active','expiring_soon')
  AND days_until_expiry BETWEEN 0 AND 30
ORDER BY days_until_expiry ASC;

-- Daily payment collection summary
CREATE OR REPLACE VIEW vw_daily_collection AS
SELECT
  payment_date,
  COUNT(*)                                                        AS transactions,
  SUM(amount)                                                     AS total_amount,
  SUM(CASE WHEN method='gcash' THEN amount ELSE 0 END)           AS gcash_total,
  SUM(CASE WHEN method='maya'  THEN amount ELSE 0 END)           AS maya_total,
  SUM(CASE WHEN method='cash'  THEN amount ELSE 0 END)           AS cash_total,
  SUM(CASE WHEN method='bank'  THEN amount ELSE 0 END)           AS bank_total
FROM payments
WHERE status = 'confirmed'
GROUP BY payment_date
ORDER BY payment_date DESC;

-- Operator summary (permit + payment at a glance)
CREATE OR REPLACE VIEW vw_operator_summary AS
SELECT
  o.id,
  o.operator_no,
  CONCAT(o.first_name,' ',o.last_name)  AS full_name,
  o.phone,
  o.address,
  o.status                              AS account_status,
  p.permit_no,
  p.expiry_date,
  p.status                              AS permit_status,
  p.payment_status,
  t.plate_no
FROM operators o
LEFT JOIN permits    p ON p.operator_id = o.id
LEFT JOIN tricycles  t ON t.operator_id = o.id
ORDER BY o.last_name ASC;

-- ============================================================
-- STORED PROCEDURES
-- ============================================================

DELIMITER $$

-- Refresh all permit statuses based on today's date
-- Run daily via Event Scheduler
CREATE PROCEDURE sp_refresh_permit_statuses()
BEGIN
  -- Expired: past expiry date
  UPDATE permits
  SET    status = 'expired', updated_at = NOW()
  WHERE  expiry_date < CURDATE()
    AND  status NOT IN ('expired','pending');

  -- Expiring soon: within next 30 days
  UPDATE permits
  SET    status = 'expiring_soon', updated_at = NOW()
  WHERE  expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    AND  status NOT IN ('expired','pending','expiring_soon');

  -- Active: more than 30 days remaining
  UPDATE permits
  SET    status = 'active', updated_at = NOW()
  WHERE  expiry_date > DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    AND  status NOT IN ('active','pending');
END$$

-- Renew a permit: extend expiry by 1 year
CREATE PROCEDURE sp_renew_permit(
  IN  p_permit_id   INT UNSIGNED,
  IN  p_renewed_by  INT UNSIGNED,
  OUT p_new_expiry  DATE
)
BEGIN
  DECLARE v_old_expiry DATE;
  DECLARE v_user_email VARCHAR(191);

  SELECT expiry_date INTO v_old_expiry
  FROM   permits WHERE id = p_permit_id;

  SELECT email INTO v_user_email
  FROM   users  WHERE id = p_renewed_by;

  SET p_new_expiry = DATE_ADD(v_old_expiry, INTERVAL 1 YEAR);

  UPDATE permits
  SET
    expiry_date    = p_new_expiry,
    type           = 'renewal',
    status         = 'active',
    payment_status = 'unpaid',
    issued_by      = p_renewed_by,
    updated_at     = NOW()
  WHERE id = p_permit_id;

  INSERT INTO audit_logs (user_id, user_email, action, entity_type, entity_id, description, ip_address)
  VALUES (p_renewed_by, v_user_email, 'PERMIT_RENEWED', 'permit', p_permit_id,
          CONCAT('Permit renewed. New expiry: ', p_new_expiry), '127.0.0.1');
END$$

-- Record a confirmed payment and mark permit as paid
CREATE PROCEDURE sp_record_payment(
  IN p_reference_no  VARCHAR(30),
  IN p_permit_id     INT UNSIGNED,
  IN p_operator_id   INT UNSIGNED,
  IN p_amount        DECIMAL(10,2),
  IN p_method        VARCHAR(10),
  IN p_ewallet_ref   VARCHAR(60),
  IN p_processed_by  INT UNSIGNED,
  IN p_remarks       TEXT
)
BEGIN
  DECLARE v_user_email VARCHAR(191);

  SELECT email INTO v_user_email
  FROM   users WHERE id = p_processed_by;

  INSERT INTO payments
    (reference_no, permit_id, operator_id, amount, method,
     ewallet_ref, status, payment_date, processed_by, remarks)
  VALUES
    (p_reference_no, p_permit_id, p_operator_id, p_amount, p_method,
     p_ewallet_ref, 'confirmed', CURDATE(), p_processed_by, p_remarks);

  UPDATE permits
  SET    payment_status = 'paid', updated_at = NOW()
  WHERE  id = p_permit_id;

  INSERT INTO audit_logs (user_id, user_email, action, entity_type, entity_id, description)
  VALUES (p_processed_by, v_user_email, 'PAYMENT_CONFIRMED', 'payment', LAST_INSERT_ID(),
          CONCAT('Payment confirmed: ', p_reference_no, ' ₱', p_amount, ' via ', p_method));
END$$

-- Get total collection for a given date range
CREATE PROCEDURE sp_collection_summary(
  IN p_date_from DATE,
  IN p_date_to   DATE
)
BEGIN
  SELECT
    COUNT(*)               AS total_transactions,
    SUM(amount)            AS total_collected,
    SUM(CASE WHEN method = 'gcash' THEN amount ELSE 0 END) AS gcash,
    SUM(CASE WHEN method = 'maya'  THEN amount ELSE 0 END) AS maya,
    SUM(CASE WHEN method = 'cash'  THEN amount ELSE 0 END) AS cash,
    SUM(CASE WHEN method = 'bank'  THEN amount ELSE 0 END) AS bank
  FROM payments
  WHERE status = 'confirmed'
    AND payment_date BETWEEN p_date_from AND p_date_to;
END$$

DELIMITER ;

-- ============================================================
-- EVENT SCHEDULER  (auto-refresh permit statuses daily)
-- ============================================================

SET GLOBAL event_scheduler = ON;

CREATE EVENT IF NOT EXISTS evt_daily_permit_refresh
  ON SCHEDULE EVERY 1 DAY
  STARTS TIMESTAMP(CURDATE(), '00:05:00')
  COMMENT 'Runs sp_refresh_permit_statuses every day at 00:05'
  DO CALL sp_refresh_permit_statuses();

-- ============================================================
-- SEED DATA
-- ============================================================

-- 1. Users
-- Default account: admin@admin.com / adminpermit
INSERT INTO users (name, email, password_hash, role, position, phone, status) VALUES
('BPLD Administrator', 'admin@admin.com', '$2b$12$WwJt9Y/zXeiavLWFsBp4meAIgCMV0W7g16d7A9C0T4wQeTz6ZUjZG', 'admin', 'Portal Administrator', '(043) 288-0001', 'active'),
('Maria Sta. Cruz', 'maria.sc@naujan.gov.ph', '$2b$12$WwJt9Y/zXeiavLWFsBp4meAIgCMV0W7g16d7A9C0T4wQeTz6ZUjZG', 'staff', 'Licensing Officer', '(043) 288-0002', 'active'),
('Jose Reyes', 'jose.r@naujan.gov.ph', '$2b$12$WwJt9Y/zXeiavLWFsBp4meAIgCMV0W7g16d7A9C0T4wQeTz6ZUjZG', 'staff', 'Records Officer', '(043) 288-0003', 'active');

-- 2. Operators
INSERT INTO operators
  (operator_no, first_name, last_name, middle_name, email, phone, address, birth_date, status, registered_at, created_by)
VALUES
('OP-2024-001','Juan',    'Dela Cruz', 'Santos',   'juan@example.com',       '09171234561','Brgy. Poblacion, Naujan','1980-05-15','active',  '2024-01-10',1),
('OP-2024-002','Maria',   'Reyes',     'Garcia',   'maria@example.com',      '09181234562','Brgy. Bancuro, Naujan',  '1975-08-22','active',  '2024-01-15',1),
('OP-2024-003','Pedro',   'Santos',    'Cruz',     'pedro@example.com',      '09191234563','Brgy. Buhangin, Naujan', '1983-03-10','active',  '2024-02-01',1),
('OP-2024-004','Rosa',    'Mendoza',   'Lim',      'rosa@example.com',       '09201234564','Brgy. Nag-Iba, Naujan',  '1990-11-30','active',  '2024-02-14',1),
('OP-2024-005','Carlos',  'Villanueva','Ramos',    'carlos@example.com',     '09211234565','Brgy. Tagumpay, Naujan', '1978-07-19','active',  '2024-03-05',1),
('OP-2024-006','Elena',   'Bautista',  'Torres',   'elena@example.com',      '09221234566','Brgy. Mabini, Naujan',   '1985-01-25','inactive','2024-03-20',1),
('OP-2024-007','Roberto', 'Gomez',     'Aquino',   'roberto@example.com',    '09231234567','Brgy. Masagana, Naujan', '1972-09-08','active',  '2024-04-10',1),
('OP-2024-008','Lorna',   'Fernandez', 'Diaz',     'lorna@example.com',      '09241234568','Brgy. Matingain, Naujan','1988-12-03','active',  '2024-04-25',1);

-- 3. Drivers
INSERT INTO drivers
  (driver_no, first_name, last_name, middle_name, email, phone, address, license_no, license_expiry, operator_id, status, registered_at, created_by)
VALUES
('DR-2024-001','Antonio',   'Cruz',      'Reyes',   'antonio@example.com',   '09251234561','Brgy. Poblacion, Naujan','N01-80-123456','2026-05-20',1,'active',  '2024-01-12',1),
('DR-2024-002','Josefa',    'Ramos',     'Santos',  'josefa@example.com',    '09261234562','Brgy. Bancuro, Naujan',  'N01-75-234567','2026-01-20',2,'active',  '2024-01-18',1),
('DR-2024-003','Ricardo',   'Torres',    'Gomez',   'ricardo@example.com',   '09271234563','Brgy. Buhangin, Naujan', 'N01-83-345678','2025-11-15',3,'active',  '2024-02-05',1),
('DR-2024-004','Natividad', 'Aquino',    'Bautista','natividad@example.com', '09281234564','Brgy. Nag-Iba, Naujan',  'N01-90-456789','2026-08-30',4,'active',  '2024-02-20',1),
('DR-2024-005','Ernesto',   'Villanueva','Diaz',    'ernesto@example.com',   '09291234565','Brgy. Tagumpay, Naujan', 'N01-78-567890','2025-12-10',5,'active',  '2024-03-08',1),
('DR-2024-006','Carmela',   'Lim',       'Cruz',    'carmela@example.com',   '09301234566','Brgy. Mabini, Naujan',   'N01-85-678901','2027-02-28',6,'inactive','2024-03-22',1),
('DR-2024-007','Domingo',   'Mendoza',   'Garcia',  'domingo@example.com',   '09311234567','Brgy. Masagana, Naujan', 'N01-72-789012','2026-03-15',7,'active',  '2024-04-15',1);

-- 4. Tricycles
INSERT INTO tricycles (plate_no, body_no, make, model, year, operator_id, status) VALUES
('TRY-1234','B-001','Honda',    'XRM 125',     2020,1,'active'),
('TRY-2345','B-002','Yamaha',   'Mio 125',     2019,2,'active'),
('TRY-3456','B-003','Honda',    'Wave 110',    2021,3,'active'),
('TRY-4567','B-004','Kawasaki', 'Barako 175',  2018,4,'active'),
('TRY-5678','B-005','Honda',    'XRM 125',     2022,5,'active'),
('TRY-6789','B-006','Yamaha',   'Sniper 150',  2020,6,'inactive'),
('TRY-7890','B-007','Honda',    'XRM 125',     2021,7,'active'),
('TRY-8901','B-008','Suzuki',   'Skydrive 125',2019,8,'active');

-- 5. Permits
INSERT INTO permits
  (permit_no, operator_id, tricycle_id, type, issued_date, expiry_date, status, fee, payment_status, issued_by)
VALUES
('TP-2024-001',1,1,'renewal','2024-01-15','2027-01-15','active',       850.00,'paid',   1),
('TP-2024-002',2,2,'new',    '2024-01-20','2027-01-20','active',       850.00,'paid',   1),
('TP-2024-003',3,3,'renewal','2024-02-05','2027-02-05','active',       850.00,'paid',   1),
('TP-2024-004',4,4,'new',    '2024-02-20','2026-01-25','expiring_soon',850.00,'paid',   1),
('TP-2024-005',5,5,'renewal','2024-03-10','2026-01-28','expiring_soon',850.00,'paid',   1),
('TP-2024-006',6,6,'new',    '2024-03-25','2025-03-25','expired',      850.00,'paid',   1),
('TP-2024-007',7,7,'renewal','2024-04-15','2025-04-15','expired',      850.00,'paid',   1),
('TP-2024-008',8,8,'new',    '2024-04-25','2027-04-25','active',       850.00,'paid',   1),
('TP-2024-009',1,1,'new',    '2024-05-10','2027-05-10','active',       850.00,'paid',   1),
('TP-2024-010',2,2,'renewal','2024-06-01','2026-01-30','expiring_soon',850.00,'pending',1),
('TP-2024-011',3,3,'new',    '2024-06-15','2027-06-15','active',       850.00,'paid',   1),
('TP-2024-012',4,4,'renewal','2024-07-01','2027-07-01','active',       850.00,'paid',   1);

-- 6. Payments
INSERT INTO payments
  (reference_no, permit_id, operator_id, amount, method, ewallet_ref, status, payment_date, processed_by, remarks)
VALUES
('PAY-2024-001',1, 1,850.00,'gcash','GC20240115001','confirmed','2024-01-15',1,'GCash Ref: GC20240115001'),
('PAY-2024-002',2, 2,850.00,'cash', NULL,           'confirmed','2024-01-20',1,'Paid at BPLD counter'),
('PAY-2024-003',3, 3,850.00,'maya', 'MY20240205003','confirmed','2024-02-05',1,'Maya Ref: MY20240205003'),
('PAY-2024-004',4, 4,850.00,'gcash','GC20240220004','confirmed','2024-02-20',1,'GCash Ref: GC20240220004'),
('PAY-2024-005',5, 5,850.00,'cash', NULL,           'confirmed','2024-03-10',1,'Paid at BPLD counter'),
('PAY-2024-006',6, 6,850.00,'bank', NULL,           'confirmed','2024-03-25',1,'LBP Transfer Ref: LBP240325'),
('PAY-2024-007',7, 7,850.00,'gcash','GC20240415007','confirmed','2024-04-15',1,'GCash Ref: GC20240415007'),
('PAY-2024-008',8, 8,850.00,'cash', NULL,           'confirmed','2024-04-25',1,'Paid at BPLD counter'),
('PAY-2024-009',9, 1,850.00,'maya', 'MY20240510009','confirmed','2024-05-10',1,'Maya Ref: MY20240510009'),
('PAY-2024-010',10,2,850.00,'gcash','GC20240601010','pending',  '2024-06-01',1,'Awaiting confirmation'),
('PAY-2024-011',11,3,850.00,'cash', NULL,           'confirmed','2024-06-15',1,'Paid at BPLD counter'),
('PAY-2024-012',12,4,850.00,'gcash','GC20240701012','confirmed','2024-07-01',1,'GCash Ref: GC20240701012'),
('PAY-2024-013',3, 3,200.00,'cash', NULL,           'confirmed','2024-08-10',1,'Late penalty fee'),
('PAY-2024-014',5, 5,850.00,'maya', 'MY20240905014','failed',   '2024-09-05',1,'Transaction timed out'),
('PAY-2024-015',1, 1, 50.00,'cash', NULL,           'confirmed','2024-10-20',1,'Sticker replacement fee');

-- 7. SMS Logs
INSERT INTO sms_logs
  (recipient, phone, message, type, status, operator_id, permit_no, sent_at, sent_by)
VALUES
('Juan Dela Cruz',   '09171234561','Your tricycle permit TP-2024-004 is expiring on Jan 25, 2026. Please visit the BPLD office to renew. - Naujan BPLD','expiry_reminder',      'sent',   1,'TP-2024-004','2025-12-26 09:00:00',1),
('Carlos Villanueva','09211234565','Your tricycle permit TP-2024-005 is expiring on Jan 28, 2026. Please visit the BPLD office to renew. - Naujan BPLD','expiry_reminder',      'sent',   5,'TP-2024-005','2025-12-29 09:00:00',1),
('Elena Bautista',   '09221234566','Your tricycle permit TP-2024-006 has EXPIRED. Please renew immediately to avoid penalties. - Naujan BPLD',           'renewal_notice',       'sent',   6,'TP-2024-006','2025-12-01 10:00:00',1),
('Roberto Gomez',    '09231234567','Your tricycle permit TP-2024-007 has EXPIRED. Please renew immediately to avoid penalties. - Naujan BPLD',           'renewal_notice',       'failed', 7,'TP-2024-007','2025-12-01 10:05:00',1),
('Juan Dela Cruz',   '09171234561','Payment of P850.00 received for permit TP-2024-001. Reference: PAY-2024-001. - Naujan BPLD',                        'payment_confirmation', 'sent',   1,'TP-2024-001','2024-01-15 14:30:00',1),
('Maria Reyes',      '09181234562','Your tricycle permit TP-2024-010 is expiring on Jan 30, 2026. Please visit the BPLD office to renew. - Naujan BPLD','expiry_reminder',      'pending',2,'TP-2024-010',NULL,                 1),
('Pedro Santos',     '09191234563','Payment of P850.00 received for permit TP-2024-003. Reference: PAY-2024-003. - Naujan BPLD',                        'payment_confirmation', 'sent',   3,'TP-2024-003','2024-02-05 11:00:00',1);

-- 8. Fee Schedule
INSERT INTO sms_templates (name, type, message, active, updated_by) VALUES
('Expiry Reminder', 'expiry_reminder', 'Your tricycle permit [PERMIT_NO] is expiring on [DATE]. Please visit the BPLD office to renew. - Naujan BPLD', 1, 1),
('Renewal Notice', 'renewal_notice', 'Your tricycle permit [PERMIT_NO] has EXPIRED. Please renew immediately to avoid penalties. - Naujan BPLD', 1, 1),
('Payment Confirmation', 'payment_confirmation', 'Payment of P[AMOUNT] received for permit [PERMIT_NO]. Reference: [REF_NO]. Thank you! - Naujan BPLD', 1, 1);

INSERT INTO fee_schedule (fee_type, label, amount, effective_dt, created_by) VALUES
('operator_permit','Tricycle Operator Permit Fee',  850.00,'2024-01-01',1),
('driver_permit',  'Tricycle Driver Permit Fee',    450.00,'2024-01-01',1),
('penalty',        'Late Renewal Penalty Fee',      200.00,'2024-01-01',1),
('sticker',        'Sticker Replacement Fee',        50.00,'2024-01-01',1);

-- 9. System Settings
INSERT INTO system_settings (setting_key, value, description) VALUES
('portal_name',          'TRIPORTAL',           'Display name of the portal'),
('municipality_name',    'Naujan',              'Municipality name'),
('province_name',        'Oriental Mindoro',    'Province name'),
('timezone',             'Asia/Manila',         'System timezone (PHP)'),
('session_timeout_min',  '30',                  'Session inactivity timeout in minutes'),
('maintenance_mode',     'false',               'Set true to enable maintenance mode'),
('allow_registration',   'true',                'Allow new permit applications from public'),
('require_approval',     'true',                'Require admin approval for new registrations'),
('sms_provider',         'Semaphore',           'SMS gateway provider name'),
('sms_sender_name',      'NAUJAN-BPLD',         'SMS sender ID shown to recipients'),
('sms_api_key',          '',                    'API key for SMS provider — store securely'),
('auto_expiry_reminder', 'true',                'Auto-send SMS reminders 30 days before expiry'),
('auto_payment_confirm', 'true',                'Auto-send SMS on payment confirmation'),
('admin_email',          'admin@admin.com',     'Email address for admin notifications'),
('max_file_upload_mb',   '10',                  'Maximum file upload size in megabytes');

-- 10. Audit Logs
INSERT INTO audit_logs (user_id, user_email, action, entity_type, entity_id, description, ip_address, created_at) VALUES
(1,'admin@naujan.gov.ph', 'PERMIT_ISSUED',       'permit',  1,  'Permit TP-2024-001 issued to Juan Dela Cruz',          '192.168.1.100','2024-01-15 09:15:00'),
(1,'admin@naujan.gov.ph', 'PAYMENT_CONFIRMED',   'payment', 1,  'Payment PAY-2024-001 confirmed. ₱850.00 via GCash',    '192.168.1.100','2024-01-15 10:30:00'),
(1,'admin@naujan.gov.ph', 'PERMIT_ISSUED',       'permit',  2,  'Permit TP-2024-002 issued to Maria Reyes',             '192.168.1.100','2024-01-20 09:00:00'),
(1,'admin@naujan.gov.ph', 'SMS_SENT',            'sms_log', 1,  'Expiry reminder sent to Juan Dela Cruz (09171234561)', '192.168.1.101','2025-12-26 09:00:00'),
(1,'admin@naujan.gov.ph', 'SMS_FAILED',          'sms_log', 4,  'SMS failed for Roberto Gomez (09231234567)',           '192.168.1.101','2025-12-01 10:05:00'),
(1,'admin@naujan.gov.ph', 'OPERATOR_DEACTIVATED','operator',6,  'Operator Elena Bautista set to inactive',              '192.168.1.100','2024-05-10 14:00:00'),
(1,'admin@naujan.gov.ph', 'PERMIT_RENEWED',      'permit',  3,  'Permit TP-2024-003 renewed. New expiry: 2027-02-05',   '192.168.1.100','2025-02-05 10:00:00'),
(2,'maria.sc@naujan.gov.ph','PAYMENT_CONFIRMED', 'payment', 5,  'Payment PAY-2024-005 confirmed. ₱850.00 cash',        '192.168.1.102','2024-03-10 11:30:00'),
(1,'admin@naujan.gov.ph', 'SETTINGS_UPDATED',    'system',  NULL,'System settings updated: session_timeout_min=30',     '192.168.1.100','2025-01-10 08:00:00'),
(1,'admin@naujan.gov.ph', 'USER_LOGIN',          'user',    1,  'Admin login successful',                               '192.168.1.100','2026-01-01 08:05:00');

-- ============================================================
-- QUICK-REFERENCE QUERIES  (uncomment to run)
-- ============================================================

-- All permits expiring within 30 days:
-- SELECT * FROM vw_expiring_permits;

-- Today's total collection:
-- SELECT total_amount FROM vw_daily_collection WHERE payment_date = CURDATE();

-- Full permit list with operator and vehicle:
-- SELECT * FROM vw_permits_full ORDER BY expiry_date ASC;

-- Refresh permit statuses to reflect today's date:
-- CALL sp_refresh_permit_statuses();

-- Renew permit ID 6:
-- CALL sp_renew_permit(6, 1, @new_expiry);
-- SELECT @new_expiry;

-- Collection summary for 2024:
-- CALL sp_collection_summary('2024-01-01', '2024-12-31');

-- ============================================================
-- END OF SCRIPT
-- ============================================================
