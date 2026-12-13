import { useEffect, useState } from 'react';
import { FaPlus, FaSearch, FaEye, FaTimes, FaFilter, FaDownload, FaCheckCircle, FaPrint } from 'react-icons/fa';
import {
  apiGetPayments, apiGetOperators, apiGetPermits,
  apiCreatePayment, apiConfirmPayment, apiDeletePayment,
  type Payment, type Operator, type Permit,
} from '../../api/client';

type TabFilter = 'all'|'paid'|'verified'|'pending'|'failed';

const methodStyle: Record<string,string> = {
  gcash:'bg-blue-100 text-blue-700', maya:'bg-green-100 text-green-700',
  cash:'bg-gray-100 text-gray-600',  bank:'bg-indigo-100 text-indigo-700',
};
const statusStyle: Record<string,string> = {
  paid:'bg-green-100 text-green-700', verified:'bg-blue-100 text-blue-700', pending:'bg-amber-100 text-amber-700', failed:'bg-red-100 text-red-600',
};

const tabs: TabFilter[] = ['all','pending','paid','verified','failed'];
const initForm = { permit_id:0, operator_id:0, amount:850, method:'cash' as Payment['method'], ewallet_ref:'', status:'paid' as Payment['status'], payment_date:'', remarks:'' };

const Payments = () => {
  const [payments,  setPayments]  = useState<Payment[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [permits,   setPermits]   = useState<Permit[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [search,    setSearch]    = useState('');
  const [methodF,   setMethodF]   = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewItem,  setViewItem]  = useState<Payment|null>(null);
  const [form,      setForm]      = useState(initForm);
  const [errors,    setErrors]    = useState<Record<string,string>>({});
  const [saving,    setSaving]    = useState(false);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);

  const load = async () => {
    try {
      const [py, ops, perms] = await Promise.all([apiGetPayments(), apiGetOperators(), apiGetPermits()]);
      setPayments(py); setOperators(ops); setPermits(perms);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const today     = new Date().toISOString().split('T')[0];
  const todayPays = payments.filter(p => p.payment_date?.startsWith(today) && ['paid','verified'].includes(p.status));
  const todayTotal= todayPays.reduce((s,p) => s + Number(p.amount), 0);
  const totalAmt  = payments.filter(p=>['paid','verified'].includes(p.status)).reduce((s,p)=>s+Number(p.amount),0);

  const filtered = payments
    .filter(p => activeTab === 'all' || p.status === activeTab)
    .filter(p => methodF === 'all' || p.method === methodF)
    .filter(p => `${p.operator_name??''} ${p.reference_no}`.toLowerCase().includes(search.toLowerCase()));

  const tabCount = (t: TabFilter) => t === 'all' ? payments.length : payments.filter(p=>p.status===t).length;

  const validate = () => {
    const e: Record<string,string> = {};
    if (!form.permit_id)   e.permit_id   = 'Select a permit';
    if (!form.operator_id) e.operator_id = 'Select an operator';
    if (!form.amount)      e.amount      = 'Enter amount';
    if ((form.method === 'gcash' || form.method === 'maya') && !form.ewallet_ref.trim())
      e.ewallet_ref = 'e-Wallet reference required for GCash/Maya';
    return e;
  };

  const handleSave = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);
    try {
      const created = await apiCreatePayment({
        permit_id:   form.permit_id,
        operator_id: form.operator_id,
        amount:      form.amount,
        method:      form.method,
        ewallet_ref: form.ewallet_ref || undefined,
        status:      form.status,
        payment_date:form.payment_date || today,
        remarks:     form.remarks || undefined,
      });
      setPayments(prev => [created, ...prev]);
      setModalOpen(false);
    } catch (err: unknown) { setErrors({ _: err instanceof Error ? err.message : 'Save failed' }); }
    finally { setSaving(false); }
  };

  const confirmOne = async (id: number) => {
    await apiConfirmPayment(id);
    setPayments(prev => prev.map(p => p.id===id ? {...p,status:'verified'} : p));
  };

  const confirmAll = async () => {
    const pending = payments.filter(p => p.status === 'pending');
    for (const p of pending) await apiConfirmPayment(p.id);
    setPayments(prev => prev.map(p => p.status==='pending' ? {...p,status:'verified'} : p));
    setConfirmAllOpen(false);
  };

  const set = (k: string, v: string|number) => setForm(prev => ({ ...prev, [k]: v }));

  if (loading) return <div className="flex items-center justify-center h-64"><span className="inline-block w-8 h-8 border-4 border-[#1a2e4a] border-t-transparent rounded-full animate-spin"/></div>;
  if (error)   return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm">⚠ {error}</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1a2e4a]">Payment Records</h1>
          <p className="text-gray-500 text-sm mt-0.5">Record and track permit fee collections.</p>
        </div>
        <div className="flex gap-2">
          <button className="inline-flex items-center gap-1.5 border border-gray-300 bg-white text-gray-600 px-3 py-2 rounded-lg text-xs font-semibold"><FaDownload size={11}/> Export</button>
          <button onClick={() => setConfirmAllOpen(true)} disabled={tabCount('pending')===0}
            className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white px-3 py-2 rounded-lg text-xs font-semibold transition-colors">
            <FaCheckCircle size={11}/> Confirm All Pending
          </button>
          <button onClick={()=>{setForm(initForm);setErrors({});setModalOpen(true);}} className="btn-primary text-xs py-2 px-4">
            <FaPlus size={11}/> Record Payment
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label:"Today's Collection", value:`₱${todayTotal.toLocaleString()}`, cls:'bg-[#c9a84c]/10 border-[#c9a84c]/30 text-[#1a2e4a]' },
          { label:'Total Collected',    value:`₱${totalAmt.toLocaleString()}`,   cls:'bg-emerald-50 border-emerald-100 text-emerald-700' },
          { label:'Pending',            value:tabCount('pending'),                cls:'bg-amber-50 border-amber-100 text-amber-700' },
          { label:'Failed',             value:tabCount('failed'),                 cls:'bg-red-50 border-red-100 text-red-600' },
        ].map(c=>(
          <div key={c.label} className={`rounded-xl border p-4 text-center ${c.cls}`}>
            <p className="text-2xl font-extrabold">{c.value}</p>
            <p className="text-xs font-semibold mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 pt-3 pb-0 border-b border-gray-100">
          <div className="flex overflow-x-auto">
            {tabs.map(t=>(
              <button key={t} onClick={()=>setActiveTab(t)}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold capitalize whitespace-nowrap border-b-2 transition-all -mb-px ${activeTab===t?'border-[#c9a84c] text-[#1a2e4a]':'border-transparent text-gray-500 hover:text-[#1a2e4a]'}`}>
                {t}
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${activeTab===t?'bg-[#1a2e4a] text-white':'bg-gray-100 text-gray-500'}`}>{tabCount(t)}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pb-3 sm:pb-0 px-1 sm:pr-2">
            <FaFilter className="text-gray-400 flex-shrink-0" size={11}/>
            <select className="input-field text-xs py-1.5 w-28 bg-white" value={methodF} onChange={e=>setMethodF(e.target.value)}>
              <option value="all">All Methods</option>
              <option value="gcash">GCash</option><option value="maya">Maya</option>
              <option value="cash">Cash</option><option value="bank">Bank</option>
            </select>
            <div className="relative">
              <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={11}/>
              <input className="input-field text-xs py-1.5 pl-7 w-44" placeholder="Search name or ref no…"
                value={search} onChange={e=>setSearch(e.target.value)}/>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f6f9] border-b border-gray-100">
              <tr>
                {['Ref No.','Operator','Permit No.','Amount','Method','Date','Status','Actions'].map(h=>(
                  <th key={h} className="text-left text-gray-500 font-semibold px-5 py-2.5 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length===0 ? (
                <tr><td colSpan={8} className="text-center py-14 text-gray-400">No payments found.</td></tr>
              ) : filtered.map(pay=>(
                <tr key={pay.id} className="hover:bg-[#f9fafb] transition-colors">
                  <td className="px-5 py-3 font-mono font-semibold text-[#1a2e4a]">{pay.reference_no}</td>
                  <td className="px-5 py-3 font-medium text-[#1a2e4a] whitespace-nowrap">{pay.operator_name??'—'}</td>
                  <td className="px-5 py-3 font-mono text-gray-600">{pay.permit_no??'—'}</td>
                  <td className="px-5 py-3 font-bold text-[#1a2e4a]">₱{Number(pay.amount).toLocaleString()}</td>
                  <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${methodStyle[pay.method]}`}>{pay.method}</span></td>
                  <td className="px-5 py-3 text-gray-500 whitespace-nowrap">{new Date(pay.payment_date).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'})}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusStyle[pay.status]}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70"/>{pay.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={()=>setViewItem(pay)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700" title="View Receipt"><FaEye size={12}/></button>
                      {pay.status==='pending'&&(
                        <button onClick={()=>confirmOne(pay.id)} className="p-1.5 rounded hover:bg-green-50 text-green-500 hover:text-green-700" title="Confirm"><FaCheckCircle size={12}/></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt */}
      {viewItem&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4 no-print">
              <h3 className="text-white font-bold text-sm">Payment Receipt</h3>
              <button onClick={()=>setViewItem(null)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 font-mono text-sm">
              <div className="text-center border-b border-dashed border-gray-300 pb-4 mb-4">
                <p className="font-bold text-[#1a2e4a] text-xs uppercase tracking-widest">Municipality of Naujan — BPLD</p>
                <p className="text-xs text-gray-500">Official Payment Receipt</p>
              </div>
              {[
                {label:'Reference No.',  value:viewItem.reference_no},
                {label:'OR Number',      value:viewItem.or_number??'N/A'},
                {label:'Date',           value:new Date(viewItem.payment_date).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})},
                {label:'Received From',  value:viewItem.operator_name??'—'},
                {label:'For Permit',     value:viewItem.permit_no??'—'},
                {label:'Amount',         value:`₱${Number(viewItem.amount).toLocaleString()}`},
                {label:'Method',         value:viewItem.method.toUpperCase()},
                {label:'Ref/e-Wallet',   value:viewItem.ewallet_ref??viewItem.bank_ref??'—'},
                {label:'Status',         value:viewItem.status.toUpperCase()},
              ].map(r=>(
                <div key={r.label} className="flex justify-between py-1.5 border-b border-dashed border-gray-100 text-xs">
                  <span className="text-gray-500">{r.label}</span>
                  <span className="font-bold text-[#1a2e4a] text-right">{r.value}</span>
                </div>
              ))}
              <p className="text-center text-xs text-gray-400 mt-4">Processed by: BPLD Administrator</p>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5 no-print">
              <button onClick={()=>setViewItem(null)} className="btn-outline text-sm px-5 py-2">Close</button>
              <button onClick={()=>window.print()} className="btn-primary text-sm px-5 py-2"><FaPrint size={12}/> Print</button>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment */}
      {modalOpen&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4">
              <h3 className="text-white font-bold text-sm">Record New Payment</h3>
              <button onClick={()=>setModalOpen(false)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 space-y-4">
              {errors._&&<p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg">{errors._}</p>}
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Operator</label>
                <select className={`input-field text-sm py-2 bg-white ${errors.operator_id?'border-red-400':''}`}
                  value={form.operator_id||''} onChange={e=>set('operator_id',Number(e.target.value))}>
                  <option value="">— Select Operator —</option>
                  {operators.map(o=><option key={o.id} value={o.id}>{o.first_name} {o.last_name}</option>)}
                </select>
                {errors.operator_id&&<p className="text-red-500 text-xs mt-0.5">{errors.operator_id}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Permit</label>
                <select className={`input-field text-sm py-2 bg-white ${errors.permit_id?'border-red-400':''}`}
                  value={form.permit_id||''} onChange={e=>set('permit_id',Number(e.target.value))}>
                  <option value="">— Select Permit —</option>
                  {permits.map(p=><option key={p.id} value={p.id}>{p.permit_no}</option>)}
                </select>
                {errors.permit_id&&<p className="text-red-500 text-xs mt-0.5">{errors.permit_id}</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Amount (₱)</label>
                  <input type="number" className={`input-field text-sm py-2 ${errors.amount?'border-red-400':''}`} value={form.amount} onChange={e=>set('amount',Number(e.target.value))}/>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Method</label>
                  <select className="input-field text-sm py-2 bg-white" value={form.method} onChange={e=>set('method',e.target.value)}>
                    <option value="cash">Cash</option><option value="gcash">GCash</option>
                    <option value="maya">Maya</option><option value="bank">Bank Transfer</option>
                  </select>
                </div>
              </div>
              {(form.method==='gcash'||form.method==='maya')&&(
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">e-Wallet Reference No. *</label>
                  <input className={`input-field text-sm py-2 ${errors.ewallet_ref?'border-red-400':''}`}
                    value={form.ewallet_ref} onChange={e=>set('ewallet_ref',e.target.value)} placeholder="e.g. GC20260101001"/>
                  {errors.ewallet_ref&&<p className="text-red-500 text-xs mt-0.5">{errors.ewallet_ref}</p>}
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Payment Date</label>
                  <input type="date" className="input-field text-sm py-2" value={form.payment_date||today} onChange={e=>set('payment_date',e.target.value)}/>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Status</label>
                  <select className="input-field text-sm py-2 bg-white" value={form.status} onChange={e=>set('status',e.target.value)}>
                    <option value="paid">Paid</option><option value="verified">Verified</option><option value="pending">Pending</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Remarks</label>
                <input className="input-field text-sm py-2" value={form.remarks} onChange={e=>set('remarks',e.target.value)} placeholder="Optional notes…"/>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={()=>setModalOpen(false)} className="btn-outline text-sm px-5 py-2">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary text-sm px-5 py-2 disabled:opacity-60">
                {saving?<span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"/>:'Record Payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm all */}
      {confirmAllOpen&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-7 text-center">
            <div className="text-4xl mb-3">✅</div>
            <h3 className="font-bold text-[#1a2e4a] text-lg mb-2">Confirm all {tabCount('pending')} pending payments?</h3>
            <p className="text-gray-500 text-sm mb-6">All pending payments will be marked as verified and their permits updated to paid.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={()=>setConfirmAllOpen(false)} className="btn-outline text-sm px-5 py-2">Cancel</button>
              <button onClick={confirmAll} className="btn-primary text-sm px-5 py-2">Confirm All</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payments;
