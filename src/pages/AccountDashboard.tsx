import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaEye, FaFileAlt, FaMoneyBillWave, FaPrint, FaSignOutAlt, FaTruck, FaUsers } from 'react-icons/fa';
import {
  apiCreatePayment,
  apiGetPaymentMethod,
  apiCreateTricycle,
  apiGetDrivers,
  apiGetOperators,
  apiGetPayments,
  apiGetPermits,
  apiGetSmsLogs,
  apiGetTricycles,
  type Driver,
  type Operator,
  type Payment,
  type GCashMethod,
  type Permit,
  type SmsLog,
  type Tricycle,
} from '../api/client';
import { getRoleHomePath, useAuth } from '../context/AuthContext';

const statusClass: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  expiring_soon: 'bg-amber-100 text-amber-700',
  expired: 'bg-red-100 text-red-700',
  pending: 'bg-gray-100 text-gray-600',
};

const AccountDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isOperator = user?.role === 'operator';
  const [operator, setOperator] = useState<Operator | null>(null);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [tricycles, setTricycles] = useState<Tricycle[]>([]);
  const [permits, setPermits] = useState<Permit[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [gcashMethod, setGcashMethod] = useState<GCashMethod | null>(null);
  const [smsLogs, setSmsLogs] = useState<SmsLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState<number | null>(null);
  const [viewingPermit, setViewingPermit] = useState<Permit | null>(null);
  const [printingPermit, setPrintingPermit] = useState<Permit | null>(null);
  const [notice, setNotice] = useState('');
  const [paymentPermit, setPaymentPermit] = useState<Permit | null>(null);
  const [gcashReference, setGcashReference] = useState('');
  const [savingTricycle, setSavingTricycle] = useState(false);
  const [tricycleForm, setTricycleForm] = useState({
    plate_no: '',
    body_no: '',
    make: '',
    model: '',
    year: String(new Date().getFullYear()),
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (isOperator) {
        const [operators, driverRows, units, permitRows, paymentRows, smsRows] = await Promise.all([
          apiGetOperators(), apiGetDrivers(), apiGetTricycles(), apiGetPermits(),
          apiGetPayments(), apiGetSmsLogs(),
        ]);
        setOperator(operators[0] ?? null);
        setDrivers(driverRows);
        setTricycles(units);
        setPermits(permitRows);
        setPayments(paymentRows);
        setSmsLogs(smsRows);
      } else {
        const [driverRows, units, permitRows, paymentRows] = await Promise.all([
          apiGetDrivers(), apiGetTricycles(), apiGetPermits(), apiGetPayments(),
        ]);
        setDriver(driverRows[0] ?? null);
        setTricycles(units);
        setPermits(permitRows);
        setPayments(paymentRows);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load your account data.');
    } finally {
      setLoading(false);
    }
  }, [isOperator]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    apiGetPaymentMethod().then(setGcashMethod).catch(() => setGcashMethod(null));
  }, []);

  useEffect(() => {
    if (loading || !location.hash) return;
    const section = document.getElementById(location.hash.slice(1));
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [loading, location.hash]);

  const requestPayment = (permit: Permit) => {
    setPaymentPermit(permit);
    setGcashReference('');
    setError('');
  };

  const submitGcashPayment = async () => {
    if (!paymentPermit) return;
    if (!user?.operator_id) {
      setError('Your account is not linked to an operator record. Contact BPLD.');
      return;
    }
    if (!gcashReference.trim()) {
      setError('Enter your GCash reference number.');
      return;
    }
    setPaying(paymentPermit.id);
    setError('');
    try {
      await apiCreatePayment({
        permit_id: paymentPermit.id,
        operator_id: Number(user.operator_id),
        amount: Number(paymentPermit.fee),
        method: 'gcash',
        ewallet_ref: gcashReference.trim(),
        status: 'pending',
      });
      setNotice('Payment request recorded as pending. Complete payment through the configured provider, then wait for confirmation.');
      setPaymentPermit(null);
      await load();
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : 'Payment request failed.');
    } finally {
      setPaying(null);
    }
  };

  const addTricycle = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSavingTricycle(true);
    try {
      const created = await apiCreateTricycle({
        ...tricycleForm,
        year: Number(tricycleForm.year),
      });
      setTricycles(current => [...current, created]);
      setTricycleForm({
        plate_no: '',
        body_no: '',
        make: '',
        model: '',
        year: String(new Date().getFullYear()),
      });
      setNotice(`${created.plate_no} was added to your tricycles. BPLD must issue its permit separately.`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not add tricycle.');
    } finally {
      setSavingTricycle(false);
    }
  };

  const printPermit = () => {
    const clearPrintState = () => document.body.classList.remove('printing-permit');
    window.addEventListener('afterprint', clearPrintState, { once: true });
    document.body.classList.add('printing-permit');
    window.print();
    window.setTimeout(clearPrintState, 1000);
  };

  const signOut = () => {
    logout();
    navigate('/login');
  };

  const fullName = user?.name || 'Account';
  const linkedPermitIds = new Set(permits.map(permit => permit.id));
  const visiblePayments = payments.filter(payment => linkedPermitIds.has(payment.permit_id));

  return (
    <div className="min-h-screen bg-[#f4f6f9]">
      <header className="bg-[#1a2e4a] border-b-2 border-[#c9a84c] text-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-[#c9a84c] p-2 rounded text-[#1a2e4a]"><FaTruck /></div>
            <div>
              <p className="font-extrabold tracking-widest">TRIPORTAL</p>
              <p className="text-xs text-[#c9a84c]">Naujan MBPLD · {isOperator ? 'Operator Portal' : 'Driver Portal'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold">{fullName}</p>
              <p className="text-xs text-gray-300 capitalize">{user?.role}</p>
            </div>
            <button onClick={signOut} className="inline-flex items-center gap-2 rounded bg-white/10 px-3 py-2 text-sm hover:bg-white/20">
              <FaSignOutAlt /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <section>
          <h1 className="text-2xl font-bold text-[#1a2e4a]">Welcome, {fullName.split(' ')[0]}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {isOperator ? 'Manage your operator records, tricycle permits, and payment history.' : 'View your driver profile and linked tricycle permit records.'}
          </p>
        </section>

        {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {notice && <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</div>}

        {loading ? (
          <div className="bg-white rounded-xl p-10 text-center text-sm text-gray-500">Loading your records…</div>
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'My Permits', value: permits.length, icon: <FaFileAlt /> },
                { label: 'Linked Tricycles', value: tricycles.length, icon: <FaTruck /> },
                ...(isOperator ? [
                  { label: 'Linked Drivers', value: drivers.length, icon: <FaUsers /> },
                  { label: 'My Payments', value: visiblePayments.length, icon: <FaMoneyBillWave /> },
                ] : []),
              ].map(item => (
                <div key={item.label} className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                  <div className="text-[#c9a84c] mb-3">{item.icon}</div>
                  <p className="text-2xl font-bold text-[#1a2e4a]">{item.value}</p>
                  <p className="text-xs text-gray-500 mt-1">{item.label}</p>
                </div>
              ))}
            </section>

            {isOperator && (
              <section id="account-add-tricycle" className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100">
                  <h2 className="font-bold text-[#1a2e4a]">Add a Tricycle</h2>
                  <p className="text-xs text-gray-500 mt-1">The tricycle will be linked to your operator account and available for BPLD permit processing.</p>
                </div>
                <form onSubmit={addTricycle} className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <input required className="input-field text-sm" placeholder="Plate number" value={tricycleForm.plate_no}
                    onChange={event => setTricycleForm(current => ({ ...current, plate_no: event.target.value }))} />
                  <input required className="input-field text-sm" placeholder="Body number" value={tricycleForm.body_no}
                    onChange={event => setTricycleForm(current => ({ ...current, body_no: event.target.value }))} />
                  <input required className="input-field text-sm" placeholder="Make" value={tricycleForm.make}
                    onChange={event => setTricycleForm(current => ({ ...current, make: event.target.value }))} />
                  <input required className="input-field text-sm" placeholder="Model" value={tricycleForm.model}
                    onChange={event => setTricycleForm(current => ({ ...current, model: event.target.value }))} />
                  <input required type="number" min="1900" max={new Date().getFullYear() + 1} className="input-field text-sm"
                    aria-label="Model year" placeholder="Year" value={tricycleForm.year}
                    onChange={event => setTricycleForm(current => ({ ...current, year: event.target.value }))} />
                  <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
                    <button type="submit" disabled={savingTricycle}
                      className="rounded bg-[#1a2e4a] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                      {savingTricycle ? 'Saving…' : 'Add Tricycle'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section id="account-permits" className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="font-bold text-[#1a2e4a]">{isOperator ? 'My Operator Profile' : 'My Driver Profile'}</h2>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                {isOperator && operator ? (
                  <>
                    <p><span className="text-gray-500">Operator No:</span> <strong>{operator.operator_no}</strong></p>
                    <p><span className="text-gray-500">Name:</span> <strong>{operator.first_name} {operator.last_name}</strong></p>
                    <p><span className="text-gray-500">Phone:</span> <strong>{operator.phone}</strong></p>
                    <p><span className="text-gray-500">Email:</span> <strong>{operator.email || user?.email}</strong></p>
                    <p className="sm:col-span-2"><span className="text-gray-500">Address:</span> <strong>{operator.address}</strong></p>
                  </>
                ) : !isOperator && driver ? (
                  <>
                    <p><span className="text-gray-500">Driver No:</span> <strong>{driver.driver_no}</strong></p>
                    <p><span className="text-gray-500">Name:</span> <strong>{driver.first_name} {driver.last_name}</strong></p>
                    <p><span className="text-gray-500">License:</span> <strong>{driver.license_no}</strong></p>
                    <p><span className="text-gray-500">License Expiry:</span> <strong>{driver.license_expiry}</strong></p>
                    <p><span className="text-gray-500">Linked Operator:</span> <strong>{driver.operator_name || '—'}</strong></p>
                  </>
                ) : (
                  <p className="text-gray-500">Your account is not linked to a {isOperator ? 'operator' : 'driver'} record. Contact BPLD to link it.</p>
                )}
              </div>
            </section>

            <section className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="font-bold text-[#1a2e4a]">Permits and Linked Tricycles</h2>
              </div>
              {permits.length === 0 ? (
                <p className="p-6 text-sm text-gray-500">No permit records are linked to your account yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                      <tr><th className="text-left px-5 py-3">Permit</th><th className="text-left px-5 py-3">Tricycle</th><th className="text-left px-5 py-3">Expiry</th><th className="text-left px-5 py-3">Status</th><th className="text-left px-5 py-3">Fee</th><th className="text-right px-5 py-3">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {permits.map(permit => (
                        <tr key={permit.id}>
                          <td className="px-5 py-3 font-medium">{permit.permit_no}</td>
                          <td className="px-5 py-3">{permit.plate_no || (permit.tricycle_id ? `Unit ${permit.tricycle_id}` : 'Driver permit')}</td>
                          <td className="px-5 py-3">{permit.expiry_date}</td>
                          <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs capitalize ${statusClass[permit.status] || statusClass.pending}`}>{permit.status.replace('_', ' ')}</span></td>
                          <td className="px-5 py-3">₱{Number(permit.fee).toLocaleString()}</td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button type="button" onClick={() => setViewingPermit(permit)} aria-label={`View permit ${permit.permit_no}`}
                                className="rounded border border-gray-200 p-2 text-[#1a2e4a] hover:bg-gray-50"><FaEye /></button>
                              <button type="button" onClick={() => setPrintingPermit(permit)} aria-label={`Print permit ${permit.permit_no}`}
                                className="rounded border border-gray-200 p-2 text-[#1a2e4a] hover:bg-gray-50"><FaPrint /></button>
                              {permit.payment_status !== 'paid' && <button disabled={paying === permit.id} onClick={() => requestPayment(permit)} className="rounded bg-[#1a2e4a] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                                {paying === permit.id ? 'Submitting…' : 'Pay with GCash'}
                              </button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={`grid grid-cols-1 ${isOperator ? 'lg:grid-cols-2' : ''} gap-5`}>
                <div id="account-payments" className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100"><h2 className="font-bold text-[#1a2e4a]">My Payment History</h2></div>
                  {visiblePayments.length ? visiblePayments.map(payment => (
                    <div key={payment.id} className="px-5 py-3 border-b border-gray-50 flex justify-between text-sm">
                      <span>{payment.reference_no} · {payment.permit_no}</span><strong>₱{Number(payment.amount).toLocaleString()} · {payment.status}</strong>
                    </div>
                  )) : <p className="p-5 text-sm text-gray-500">No payment records yet.</p>}
                </div>
                {isOperator && <div id="account-sms" className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100"><h2 className="font-bold text-[#1a2e4a]">My SMS History</h2></div>
                  {smsLogs.length ? smsLogs.slice(0, 6).map(log => (
                    <div key={log.id} className="px-5 py-3 border-b border-gray-50 text-sm">
                      <p className="font-medium">{log.type.replace(/_/g, ' ')}</p><p className="text-xs text-gray-500">{log.created_at} · {log.status}</p>
                    </div>
                  )) : <p className="p-5 text-sm text-gray-500">No SMS reminders yet.</p>}
                </div>}
              </section>
          </>
        )}
      </main>

      {paymentPermit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="gcash-payment-title">
          <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#1a2e4a] px-5 py-4 text-white">
              <h2 id="gcash-payment-title" className="font-bold">Pay Permit with GCash</h2>
              <button type="button" onClick={() => setPaymentPermit(null)} className="text-white/70 hover:text-white">Close</button>
            </div>
            <div className="space-y-4 p-5 text-sm">
              {!gcashMethod?.enabled ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
                  GCash payments are currently unavailable. Please contact BPLD.
                </div>
              ) : (
                <>
                  <div className="rounded-lg bg-[#f4f6f9] p-4">
                    <p className="font-semibold text-[#1a2e4a]">{gcashMethod.accountName}</p>
                    <p className="mt-1 text-gray-600">{gcashMethod.mobile}</p>
                    <p className="mt-2 text-xs text-gray-500">{gcashMethod.instructions}</p>
                  </div>
                  {gcashMethod.qrUrl && (
                    <img src={gcashMethod.qrUrl} alt="GCash QR code" className="mx-auto max-h-64 rounded-lg border border-gray-200 object-contain" />
                  )}
                  <div className="flex justify-between rounded-lg border border-gray-200 p-3">
                    <span className="text-gray-500">Permit fee</span>
                    <strong className="text-[#1a2e4a]">₱{Number(paymentPermit.fee).toLocaleString()}</strong>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">GCash Reference Number</label>
                    <input
                      className="input-field"
                      value={gcashReference}
                      onChange={event => setGcashReference(event.target.value)}
                      placeholder="Enter the reference shown by GCash"
                    />
                  </div>
                  <button type="button" disabled={paying === paymentPermit.id} onClick={() => void submitGcashPayment()}
                    className="btn-primary w-full justify-center disabled:opacity-50">
                    {paying === paymentPermit.id ? 'Submitting…' : 'Submit Payment Reference'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {viewingPermit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="account-permit-title">
          <div className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#1a2e4a] px-5 py-4 text-white">
              <h2 id="account-permit-title" className="font-bold">Permit Details</h2>
              <button type="button" onClick={() => setViewingPermit(null)} className="text-white/70 hover:text-white">Close</button>
            </div>
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between">
                <strong className="font-mono text-lg text-[#1a2e4a]">{viewingPermit.permit_no}</strong>
                <span className={`rounded-full px-3 py-1 text-xs capitalize ${statusClass[viewingPermit.status] || statusClass.pending}`}>
                  {viewingPermit.status.replace('_', ' ')}
                </span>
              </div>
              {[
                { label: 'Operator', value: viewingPermit.operator_name || operator?.first_name && `${operator.first_name} ${operator.last_name}` || driver?.operator_name || '—' },
                { label: 'Tricycle', value: viewingPermit.plate_no || `Unit ${viewingPermit.tricycle_id}` },
                { label: 'Type', value: viewingPermit.type },
                { label: 'Routing', value: viewingPermit.routing },
                { label: 'Issued', value: new Date(`${viewingPermit.issued_date}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) },
                { label: 'Expires', value: new Date(`${viewingPermit.expiry_date}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) },
                { label: 'Fee', value: `₱${Number(viewingPermit.fee).toLocaleString()}` },
                { label: 'Payment', value: viewingPermit.payment_status },
              ].map(item => (
                <div key={item.label} className="flex justify-between gap-4 border-b border-gray-100 py-2">
                  <span className="text-gray-500">{item.label}</span><strong className="text-right capitalize text-[#1a2e4a]">{item.value}</strong>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 px-5 pb-5">
              <button type="button" onClick={() => setViewingPermit(null)} className="btn-outline text-sm">Close</button>
              <button type="button" onClick={() => { setPrintingPermit(viewingPermit); setViewingPermit(null); }} className="btn-primary text-sm">
                <FaPrint /> Print Permit
              </button>
            </div>
          </div>
        </div>
      )}

      {printingPermit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 px-4 py-6">
          <div className="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="permit-print-target m-5 border-2 border-[#1a2e4a] p-8 font-serif">
              <div className="mb-6 border-b border-gray-300 pb-4 text-center">
                <p className="text-xs uppercase tracking-widest text-gray-500">Republic of the Philippines</p>
                <p className="text-lg font-bold uppercase tracking-wide text-[#1a2e4a]">Municipality of Naujan</p>
                <p className="text-sm text-gray-600">Province of Oriental Mindoro</p>
                <p className="mt-1 text-sm font-semibold text-gray-700">Business Permit and License Division</p>
              </div>
              <div className="mb-6 text-center">
                <h2 className="text-xl font-extrabold uppercase tracking-widest text-[#1a2e4a]">Tricycle Operator Permit</h2>
                <p className="mt-1 text-xs text-gray-500">Official Document — Not Transferable</p>
              </div>
              <div className="space-y-3 text-sm">
                {[
                  { label: 'Permit No.', value: printingPermit.permit_no },
                  { label: 'Operator', value: printingPermit.operator_name || operator?.first_name && `${operator.first_name} ${operator.last_name}` || driver?.operator_name || '—' },
                  { label: 'Plate No.', value: printingPermit.plate_no || `Unit ${printingPermit.tricycle_id}` },
                  { label: 'Routing', value: printingPermit.routing },
                  { label: 'Date Issued', value: new Date(`${printingPermit.issued_date}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) },
                  { label: 'Valid Until', value: new Date(`${printingPermit.expiry_date}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) },
                  { label: 'Status', value: printingPermit.status.replace('_', ' ') },
                ].map(item => (
                  <div key={item.label} className="flex justify-between gap-4 border-b border-dashed border-gray-300 pb-2">
                    <span className="text-gray-600">{item.label}</span><strong className="capitalize text-[#1a2e4a]">{item.value}</strong>
                  </div>
                ))}
              </div>
              <div className="mt-12 flex items-end justify-between border-t border-gray-300 pt-6">
                <div className="text-center">
                  <div className="mb-1 w-40 border-b border-gray-500" />
                  <p className="text-xs text-gray-500">Authorized Signature</p>
                  <p className="text-xs font-semibold text-[#1a2e4a]">BPLD Chief</p>
                </div>
                <div className="flex h-20 w-20 items-center justify-center border-2 border-dashed border-gray-300 text-center text-xs text-gray-400">Official<br />Seal</div>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2 px-5 pb-5">
              <button type="button" onClick={() => setPrintingPermit(null)} className="btn-outline text-sm">Close</button>
              <button type="button" onClick={printPermit} className="btn-primary text-sm"><FaPrint /> Print</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountDashboard;
