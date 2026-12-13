import { useEffect, useState } from 'react';
import { FaPlus, FaSearch, FaEdit, FaTrash, FaTimes, FaEye, FaPrint, FaFilter, FaSync } from 'react-icons/fa';
import {
  apiGetPermits, apiGetOperators, apiGetTricycles, apiCreateTricycle,
  apiCreatePermit, apiUpdatePermit, apiDeletePermit, apiRenewPermit,
  type Permit, type Operator, type Tricycle,
} from '../../api/client';

type TabFilter = 'all'|'active'|'expiring_soon'|'expired'|'pending';

const statusStyle: Record<string,string> = {
  active:'bg-green-100 text-green-700', expiring_soon:'bg-amber-100 text-amber-700',
  expired:'bg-red-100 text-red-600',    pending:'bg-gray-100 text-gray-500',
};
const statusDot: Record<string,string> = {
  active:'bg-green-500', expiring_soon:'bg-amber-400', expired:'bg-red-500', pending:'bg-gray-400',
};
const payStyle: Record<string,string> = {
  paid:'bg-green-100 text-green-700', pending:'bg-amber-100 text-amber-700', unpaid:'bg-red-100 text-red-600',
};

const tabs: TabFilter[] = ['all','active','expiring_soon','expired','pending'];
const initForm = { operator_id:0, tricycle_id:0, driver_id:null as number|null, type:'new' as 'new'|'renewal', routing:'', issued_date:'', expiry_date:'', status:'pending' as Permit['status'], fee:850, payment_status:'unpaid' as Permit['payment_status'] };

const Permits = () => {
  const [permits,   setPermits]   = useState<Permit[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [tricycles, setTricycles] = useState<Tricycle[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [search,    setSearch]    = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewItem,  setViewItem]  = useState<Permit|null>(null);
  const [printItem, setPrintItem] = useState<Permit|null>(null);
  const [editItem,  setEditItem]  = useState<Permit|null>(null);
  const [deleteId,  setDeleteId]  = useState<number|null>(null);
  const [renewId,   setRenewId]   = useState<number|null>(null);
  const [form,      setForm]      = useState(initForm);
  const [errors,    setErrors]    = useState<Record<string,string>>({});
  const [saving,    setSaving]    = useState(false);
  const [banner,    setBanner]    = useState('');
  const [addTricycleOpen, setAddTricycleOpen] = useState(false);
  const [savingTricycle, setSavingTricycle] = useState(false);
  const [tricycleError, setTricycleError] = useState('');
  const [newTricycle, setNewTricycle] = useState({
    plate_no: '', body_no: '', make: '', model: '', year: String(new Date().getFullYear()),
  });

  const load = async () => {
    try {
      const [p, ops, tri] = await Promise.all([apiGetPermits(), apiGetOperators(), apiGetTricycles()]);
      setPermits(p); setOperators(ops); setTricycles(tri);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const getOp  = (id: number | string) => operators.find(o => Number(o.id) === Number(id));
  const getTri = (id: number | string) => tricycles.find(t => Number(t.id) === Number(id));

  const filtered = permits
    .filter(p => activeTab === 'all' || p.status === activeTab)
    .filter(p => {
      const name = `${p.operator_name ?? ''} ${p.permit_no}`.toLowerCase();
      return name.includes(search.toLowerCase());
    });

  const tabCount = (t: TabFilter) => t === 'all' ? permits.length : permits.filter(p => p.status === t).length;

  const openAdd  = () => {
    setEditItem(null); setForm(initForm); setErrors({});
    setAddTricycleOpen(false); setTricycleError('');
    setNewTricycle({ plate_no: '', body_no: '', make: '', model: '', year: String(new Date().getFullYear()) });
    setModalOpen(true);
  };
  const openEdit = (p: Permit) => {
    setEditItem(p);
    setForm({ operator_id:p.operator_id, tricycle_id:p.tricycle_id ?? 0, driver_id:p.driver_id ?? null, type:p.type, routing:p.routing, issued_date:p.issued_date,
              expiry_date:p.expiry_date, status:p.status, fee:p.fee, payment_status:p.payment_status });
    setErrors({}); setAddTricycleOpen(false); setTricycleError(''); setModalOpen(true);
  };

  const handleAddTricycle = async () => {
    if (!form.operator_id) {
      setTricycleError('Select an operator before adding a tricycle.');
      return;
    }
    if (![newTricycle.plate_no, newTricycle.body_no, newTricycle.make, newTricycle.model].every(value => value.trim())) {
      setTricycleError('Enter the plate number, body number, make, and model.');
      return;
    }
    const modelYear = Number(newTricycle.year);
    if (!Number.isInteger(modelYear) || modelYear < 1900 || modelYear > new Date().getFullYear() + 1) {
      setTricycleError('Enter a valid tricycle model year.');
      return;
    }
    setSavingTricycle(true);
    setTricycleError('');
    try {
      const created = await apiCreateTricycle({
        ...newTricycle,
        year: modelYear,
        operator_id: form.operator_id,
      });
      setTricycles(current => [...current, created]);
      setForm(current => ({ ...current, tricycle_id: created.id }));
      setAddTricycleOpen(false);
      setNewTricycle({ plate_no: '', body_no: '', make: '', model: '', year: String(new Date().getFullYear()) });
    } catch (createError) {
      setTricycleError(createError instanceof Error ? createError.message : 'Could not add tricycle.');
    } finally {
      setSavingTricycle(false);
    }
  };

  const validate = () => {
    const e: Record<string,string> = {};
    if (!form.operator_id)  e.operator_id  = 'Select an operator';
    if (!form.tricycle_id && !form.driver_id) e.tricycle_id = 'Select a tricycle';
    if (!form.routing.trim()) e.routing = 'Enter the permitted route or area';
    if (!form.issued_date)  e.issued_date  = 'Required';
    if (!form.expiry_date)  e.expiry_date  = 'Required';
    return e;
  };

  const handleSave = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);
    try {
      if (editItem) {
        const up = await apiUpdatePermit(editItem.id, form);
        setPermits(prev => prev.map(p => p.id === up.id ? { ...p, ...up } : p));
      } else {
        const year = new Date().getFullYear();
        const no   = `TP-${year}-${String(permits.length + 1).padStart(3,'0')}`;
        const cr   = await apiCreatePermit({ ...form, permit_no: no });
        setPermits(prev => [cr, ...prev]);
      }
      setModalOpen(false);
    } catch (err: unknown) { setErrors({ _: err instanceof Error ? err.message : 'Save failed' }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    await apiDeletePermit(id);
    setPermits(prev => prev.filter(p => p.id !== id));
    setDeleteId(null);
  };

  const handleRenew = async (id: number) => {
    setSaving(true);
    try {
      const up = await apiRenewPermit(id);
      setPermits(prev => prev.map(p => p.id === id ? { ...p, ...up } : p));
      setBanner('Permit renewed successfully!');
      setTimeout(() => setBanner(''), 3000);
    } finally { setSaving(false); setRenewId(null); }
  };

  const countDownLabel = (p: Permit) => {
    const days = p.days_until_expiry ?? Math.round((new Date(p.expiry_date).getTime() - Date.now()) / 86400000);
    if (days < 0)  return <span className="text-xs text-red-500 font-semibold">{Math.abs(days)}d ago</span>;
    if (days <= 30) return <span className="text-xs text-amber-600 font-semibold">{days}d left</span>;
    return <span className="text-xs text-green-600">{days}d left</span>;
  };

  const set = (k: string, v: string|number) => setForm(prev => ({ ...prev, [k]: v }));

  if (loading) return <div className="flex items-center justify-center h-64"><span className="inline-block w-8 h-8 border-4 border-[#1a2e4a] border-t-transparent rounded-full animate-spin"/></div>;
  if (error)   return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm">⚠ {error}</div>;

  return (
    <div className="space-y-5">
      {banner && <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-5 py-3 text-sm font-semibold flex items-center gap-2">✓ {banner}</div>}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1a2e4a]">Permit Registry</h1>
          <p className="text-gray-500 text-sm mt-0.5">Issue and manage tricycle operator permits.</p>
        </div>
        <button onClick={openAdd} className="btn-primary text-xs py-2 px-4"><FaPlus size={11}/> Issue Permit</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label:'Active',        count:tabCount('active'),        cls:'bg-green-50 text-green-700 border-green-100' },
          { label:'Expiring Soon', count:tabCount('expiring_soon'), cls:'bg-amber-50 text-amber-700 border-amber-100' },
          { label:'Expired',       count:tabCount('expired'),       cls:'bg-red-50 text-red-600 border-red-100' },
          { label:'Total',         count:tabCount('all'),           cls:'bg-white text-[#1a2e4a] border-gray-200' },
        ].map(c=>(
          <div key={c.label} className={`rounded-xl border p-4 text-center ${c.cls}`}>
            <p className="text-2xl font-extrabold">{c.count}</p>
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
                {t.replace('_',' ')}
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${activeTab===t?'bg-[#1a2e4a] text-white':'bg-gray-100 text-gray-500'}`}>{tabCount(t)}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pb-3 sm:pb-0 px-1 sm:pr-2">
            <FaFilter className="text-gray-400" size={11}/>
            <div className="relative">
              <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={11}/>
              <input className="input-field text-xs py-1.5 pl-7 w-48" placeholder="Search permit or operator…"
                value={search} onChange={e=>setSearch(e.target.value)}/>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f6f9] border-b border-gray-100">
              <tr>
                {['Permit No.','Operator','Tricycle','Routing','Type','Issued','Expiry','Status','Payment','Actions'].map(h=>(
                  <th key={h} className="text-left text-gray-500 font-semibold px-4 py-2.5 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length===0 ? (
                <tr><td colSpan={10} className="text-center py-14 text-gray-400">No permits found.</td></tr>
              ) : filtered.map(p=>(
                <tr key={p.id} className={`hover:bg-[#f9fafb] transition-colors ${p.status==='expiring_soon'?'bg-amber-50/30':p.status==='expired'?'bg-red-50/30':''}`}>
                  <td className="px-4 py-3 font-mono font-semibold text-[#1a2e4a]">{p.permit_no}</td>
                  <td className="px-4 py-3 font-medium text-[#1a2e4a] whitespace-nowrap">{p.operator_name ?? (getOp(p.operator_id) ? `${getOp(p.operator_id)!.first_name} ${getOp(p.operator_id)!.last_name}` : '—')}</td>
                  <td className="px-4 py-3 text-gray-600">{p.plate_no ?? getTri(p.tricycle_id ?? 0)?.plate_no ?? 'Driver permit'}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{p.routing}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded text-xs font-semibold ${p.type==='new'?'bg-blue-100 text-blue-700':'bg-purple-100 text-purple-700'}`}>{p.type}</span></td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{new Date(p.issued_date).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'2-digit'})}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div>{new Date(p.expiry_date).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'2-digit'})}</div>
                    {countDownLabel(p)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusStyle[p.status]}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusDot[p.status]}`}/>{p.status.replace('_',' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3"><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${payStyle[p.payment_status]}`}>{p.payment_status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={()=>setViewItem(p)}  className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700" title="View"><FaEye size={12}/></button>
                      <button onClick={()=>openEdit(p)}      className="p-1.5 rounded hover:bg-blue-50 text-blue-500 hover:text-blue-700" title="Edit"><FaEdit size={12}/></button>
                      <button onClick={()=>setRenewId(p.id)} className="p-1.5 rounded hover:bg-green-50 text-green-500 hover:text-green-700" title="Renew"><FaSync size={12}/></button>
                      <button onClick={()=>setPrintItem(p)}  className="p-1.5 rounded hover:bg-indigo-50 text-indigo-500 hover:text-indigo-700" title="Print"><FaPrint size={12}/></button>
                      <button onClick={()=>setDeleteId(p.id)} className="p-1.5 rounded hover:bg-red-50 text-red-400 hover:text-red-600" title="Delete"><FaTrash size={12}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Renew confirm */}
      {renewId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-7 text-center">
            <div className="text-4xl mb-3">🔄</div>
            <h3 className="font-bold text-[#1a2e4a] text-lg mb-2">Renew this permit?</h3>
            <p className="text-gray-500 text-sm mb-6">The expiry date will be extended by 1 year. Payment status will reset to <strong>unpaid</strong>.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={()=>setRenewId(null)} className="btn-outline text-sm px-5 py-2">Cancel</button>
              <button onClick={()=>handleRenew(renewId)} disabled={saving} className="btn-primary text-sm px-5 py-2 disabled:opacity-60">
                {saving?<span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"/>:'Confirm Renewal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View */}
      {viewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4">
              <h3 className="text-white font-bold text-sm">Permit Details</h3>
              <button onClick={()=>setViewItem(null)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 space-y-2">
              <div className="flex items-center justify-between mb-3">
                <p className="font-mono font-bold text-[#1a2e4a] text-lg">{viewItem.permit_no}</p>
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${statusStyle[viewItem.status]}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusDot[viewItem.status]}`}/>{viewItem.status.replace('_',' ')}
                </span>
              </div>
              {[
                {label:'Operator', value:viewItem.operator_name ?? (getOp(viewItem.operator_id) ? `${getOp(viewItem.operator_id)!.first_name} ${getOp(viewItem.operator_id)!.last_name}` : '—')},
                {label:'Tricycle', value:viewItem.plate_no ?? getTri(viewItem.tricycle_id ?? 0)?.plate_no ?? 'Driver permit'},
                {label:'Type',     value:viewItem.type},
                {label:'Routing',  value:viewItem.routing},
                {label:'Issued',   value:new Date(viewItem.issued_date).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})},
                {label:'Expiry',   value:new Date(viewItem.expiry_date).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})},
                {label:'Fee',      value:`₱${viewItem.fee.toLocaleString()}`},
                {label:'Payment',  value:viewItem.payment_status},
              ].map(r=>(
                <div key={r.label} className="flex justify-between py-1.5 border-b border-gray-50 text-sm">
                  <span className="text-gray-500 font-medium">{r.label}</span>
                  <span className="text-[#1a2e4a] font-semibold capitalize">{r.value}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button onClick={()=>setViewItem(null)} className="btn-outline text-sm px-5 py-2">Close</button>
              <button onClick={()=>{setPrintItem(viewItem);setViewItem(null);}} className="btn-primary text-sm px-5 py-2"><FaPrint size={12}/> Print</button>
            </div>
          </div>
        </div>
      )}

      {/* Print */}
      {printItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4 no-print">
              <h3 className="text-white font-bold text-sm">Print Permit</h3>
              <button onClick={()=>setPrintItem(null)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6">
              <div className="border-2 border-[#1a2e4a] rounded-lg p-6 font-serif">
                <div className="text-center border-b border-gray-300 pb-4 mb-4">
                  <p className="text-xs text-gray-500 uppercase tracking-widest">Republic of the Philippines</p>
                  <p className="text-sm font-bold text-[#1a2e4a] uppercase tracking-wider">Municipality of Naujan</p>
                  <p className="text-xs text-gray-600">Province of Oriental Mindoro</p>
                  <p className="text-xs font-semibold text-gray-700 mt-1">Business Permit and License Division</p>
                </div>
                <div className="text-center mb-4">
                  <p className="text-base font-extrabold text-[#1a2e4a] uppercase tracking-widest">Tricycle Operator Permit</p>
                  <p className="text-xs text-gray-500 mt-0.5">Official Document — Not Transferable</p>
                </div>
                <div className="space-y-2 text-sm">
                  {[
                    {label:'Permit No.',  value:printItem.permit_no},
                    {label:'Operator',    value:printItem.operator_name ?? (getOp(printItem.operator_id) ? `${getOp(printItem.operator_id)!.first_name} ${getOp(printItem.operator_id)!.last_name}` : '—')},
                    {label:'Plate No.',   value:printItem.plate_no ?? getTri(printItem.tricycle_id ?? 0)?.plate_no ?? 'Driver permit'},
                    {label:'Routing',     value:printItem.routing},
                    {label:'Date Issued', value:new Date(printItem.issued_date).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})},
                    {label:'Valid Until', value:new Date(printItem.expiry_date).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})},
                  ].map(r=>(
                    <div key={r.label} className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                      <span className="text-gray-600 font-medium">{r.label}</span>
                      <span className="font-bold text-[#1a2e4a]">{r.value}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-6 pt-4 border-t border-gray-300 flex justify-between items-end">
                  <div className="text-center">
                    <div className="w-32 border-b border-gray-400 mb-1"/>
                    <p className="text-xs text-gray-500">Authorized Signature</p>
                    <p className="text-xs font-semibold text-[#1a2e4a]">BPLD Chief</p>
                  </div>
                  <div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded flex items-center justify-center">
                    <span className="text-xs text-gray-400 text-center">Official<br/>Seal</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5 no-print">
              <button onClick={()=>setPrintItem(null)} className="btn-outline text-sm px-5 py-2">Close</button>
              <button onClick={()=>window.print()} className="btn-primary text-sm px-5 py-2"><FaPrint size={12}/> Print</button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4 sticky top-0">
              <h3 className="text-white font-bold text-sm">{editItem?'Edit Permit':'Issue New Permit'}</h3>
              <button onClick={()=>setModalOpen(false)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 space-y-4">
              {errors._&&<p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg">{errors._}</p>}
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Operator</label>
                <select className={`input-field text-sm py-2 bg-white ${errors.operator_id?'border-red-400':''}`}
                  value={form.operator_id||''} onChange={e=>{
                    setForm(current=>({...current,operator_id:Number(e.target.value)||0,tricycle_id:0}));
                    setAddTricycleOpen(false);
                  }}>
                  <option value="">— Select Operator —</option>
                  {operators.map(o=><option key={o.id} value={o.id}>{o.first_name} {o.last_name} ({o.operator_no})</option>)}
                </select>
                {errors.operator_id&&<p className="text-red-500 text-xs mt-0.5">{errors.operator_id}</p>}
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide">Tricycle</label>
                  <button type="button" disabled={!form.operator_id} onClick={()=>{setTricycleError('');setAddTricycleOpen(open=>!open);}}
                    className="text-xs font-semibold text-[#1a2e4a] hover:text-[#c9a84c] disabled:text-gray-300">
                    <FaPlus className="inline mr-1" size={9}/>Add Tricycle
                  </button>
                </div>
                <select className={`input-field text-sm py-2 bg-white ${errors.tricycle_id?'border-red-400':''}`}
                  value={form.tricycle_id||''} onChange={e=>set('tricycle_id',Number(e.target.value))}>
                  <option value="">— Select Tricycle —</option>
                  {tricycles.filter(t=>Number(t.operator_id)===Number(form.operator_id)).map(t=><option key={t.id} value={t.id}>{t.plate_no} — {t.make} {t.model}</option>)}
                </select>
                {errors.tricycle_id&&<p className="text-red-500 text-xs mt-0.5">{errors.tricycle_id}</p>}
                {addTricycleOpen&&(
                  <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-3">
                    <p className="text-xs font-semibold text-[#1a2e4a]">Register a tricycle for the selected operator</p>
                    <div className="grid grid-cols-2 gap-2">
                      <input required className="input-field text-xs py-2" placeholder="Plate number" value={newTricycle.plate_no}
                        onChange={e=>setNewTricycle(current=>({...current,plate_no:e.target.value}))}/>
                      <input required className="input-field text-xs py-2" placeholder="Body number" value={newTricycle.body_no}
                        onChange={e=>setNewTricycle(current=>({...current,body_no:e.target.value}))}/>
                      <input required className="input-field text-xs py-2" placeholder="Make" value={newTricycle.make}
                        onChange={e=>setNewTricycle(current=>({...current,make:e.target.value}))}/>
                      <input required className="input-field text-xs py-2" placeholder="Model" value={newTricycle.model}
                        onChange={e=>setNewTricycle(current=>({...current,model:e.target.value}))}/>
                      <input required type="number" min="1900" max={new Date().getFullYear()+1} className="input-field text-xs py-2"
                        aria-label="Model year" placeholder="Year" value={newTricycle.year}
                        onChange={e=>setNewTricycle(current=>({...current,year:e.target.value}))}/>
                    </div>
                    {tricycleError&&<p role="alert" className="text-xs text-red-600">{tricycleError}</p>}
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={()=>setAddTricycleOpen(false)} className="btn-outline text-xs px-3 py-1.5">Cancel</button>
                      <button type="button" disabled={savingTricycle} onClick={()=>void handleAddTricycle()}
                        className="btn-primary text-xs px-3 py-1.5 disabled:opacity-50">{savingTricycle?'Saving…':'Save Tricycle'}</button>
                    </div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Type</label>
                  <select className="input-field text-sm py-2 bg-white" value={form.type} onChange={e=>set('type',e.target.value)}>
                    <option value="new">New</option><option value="renewal">Renewal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Routing / Route Area</label>
                  <input className={`input-field text-sm py-2 ${errors.routing?'border-red-400':''}`}
                    value={form.routing} onChange={e=>set('routing',e.target.value)}
                    placeholder="e.g. Poblacion - Bancuro route"/>
                  {errors.routing&&<p className="text-red-500 text-xs mt-0.5">{errors.routing}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Issued</label>
                  <input type="date" className={`input-field text-sm py-2 ${errors.issued_date?'border-red-400':''}`} value={form.issued_date} onChange={e=>set('issued_date',e.target.value)}/>
                  {errors.issued_date&&<p className="text-red-500 text-xs mt-0.5">{errors.issued_date}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Expiry</label>
                  <input type="date" className={`input-field text-sm py-2 ${errors.expiry_date?'border-red-400':''}`} value={form.expiry_date} onChange={e=>set('expiry_date',e.target.value)}/>
                  {errors.expiry_date&&<p className="text-red-500 text-xs mt-0.5">{errors.expiry_date}</p>}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Status</label>
                  <select className="input-field text-sm py-2 bg-white" value={form.status} onChange={e=>set('status',e.target.value)}>
                    <option value="active">Active</option><option value="expiring_soon">Expiring Soon</option>
                    <option value="expired">Expired</option><option value="pending">Pending</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Fee (₱)</label>
                  <input type="number" className="input-field text-sm py-2" value={form.fee} onChange={e=>set('fee',Number(e.target.value))}/>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Payment</label>
                  <select className="input-field text-sm py-2 bg-white" value={form.payment_status} onChange={e=>set('payment_status',e.target.value)}>
                    <option value="paid">Paid</option><option value="pending">Pending</option><option value="unpaid">Unpaid</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={()=>setModalOpen(false)} className="btn-outline text-sm px-5 py-2">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary text-sm px-5 py-2 disabled:opacity-60">
                {saving?<span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"/>:(editItem?'Save Changes':'Issue Permit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteId!==null&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-7 text-center">
            <div className="text-4xl mb-3">🗑️</div>
            <h3 className="font-bold text-[#1a2e4a] text-lg mb-2">Delete this permit?</h3>
            <p className="text-gray-500 text-sm mb-6">This is permanent and cannot be undone.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={()=>setDeleteId(null)} className="btn-outline text-sm px-5 py-2">Cancel</button>
              <button onClick={()=>handleDelete(deleteId)} className="bg-red-500 hover:bg-red-600 text-white px-5 py-2 rounded text-sm font-semibold transition-colors">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Permits;
