import { useEffect, useState } from 'react';
import { FaPlus, FaSearch, FaEdit, FaBan, FaCheckCircle, FaTimes, FaDownload, FaEye, FaFilter } from 'react-icons/fa';
import {
  apiGetDrivers, apiGetOperators, apiCreateDriver, apiUpdateDriver, apiToggleDriver,
  type Driver, type Operator,
} from '../../api/client';

const BARANGAYS = ['Poblacion','Bancuro','Buhangin','Nag-Iba','Tagumpay','Mabini','Masagana','Matingain','Bucayao','Concepcion'];
const ITEMS_PER_PAGE = 8;
const initForm = { first_name:'', last_name:'', middle_name:'', email:'', phone:'', address:'', license_no:'', license_expiry:'', operator_id:0, status:'active' as 'active'|'inactive' };

const Drivers = () => {
  const [drivers,   setDrivers]   = useState<Driver[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [search,    setSearch]    = useState('');
  const [statusF,   setStatusF]   = useState('all');
  const [page,      setPage]      = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [viewItem,  setViewItem]  = useState<Driver | null>(null);
  const [editItem,  setEditItem]  = useState<Driver | null>(null);
  const [form,      setForm]      = useState(initForm);
  const [errors,    setErrors]    = useState<Record<string,string>>({});
  const [saving,    setSaving]    = useState(false);

  const today = new Date();
  const in30  = new Date(); in30.setDate(today.getDate() + 30);
  const licExpiring = (d: Driver) => { const e = new Date(d.license_expiry); return e >= today && e <= in30; };
  const licExpired  = (d: Driver) => new Date(d.license_expiry) < today;

  const load = async () => {
    try {
      const [dr, ops] = await Promise.all([apiGetDrivers(), apiGetOperators()]);
      setDrivers(dr); setOperators(ops);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = drivers.filter(d => {
    const name = `${d.first_name} ${d.last_name} ${d.driver_no} ${d.license_no}`.toLowerCase();
    return name.includes(search.toLowerCase()) && (statusF === 'all' || d.status === statusF);
  });
  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated  = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const getOpName  = (id: number) => { const o = operators.find(x => x.id === id); return o ? `${o.first_name} ${o.last_name}` : '—'; };

  const openAdd = () => { setEditItem(null); setForm(initForm); setErrors({}); setModalOpen(true); };
  const openEdit = (d: Driver) => {
    setEditItem(d);
    setForm({ first_name:d.first_name, last_name:d.last_name, middle_name:d.middle_name, email:d.email, phone:d.phone,
              address:d.address, license_no:d.license_no, license_expiry:d.license_expiry, operator_id:d.operator_id, status:d.status });
    setErrors({}); setModalOpen(true);
  };

  const validate = () => {
    const e: Record<string,string> = {};
    if (!form.first_name.trim())   e.first_name    = 'Required';
    if (!form.last_name.trim())    e.last_name     = 'Required';
    if (!form.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.email = 'Invalid email';
    if (!form.phone.trim())        e.phone         = 'Required';
    if (!form.license_no.trim())   e.license_no    = 'Required';
    if (!form.license_expiry)      e.license_expiry= 'Required';
    if (!form.operator_id)         e.operator_id   = 'Select an operator';
    return e;
  };

  const handleSave = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);
    try {
      if (editItem) {
        const updated = await apiUpdateDriver(editItem.id, form);
        setDrivers(prev => prev.map(d => d.id === updated.id ? updated : d));
      } else {
        const year = new Date().getFullYear();
        const no   = `DR-${year}-${String(drivers.length + 1).padStart(3,'0')}`;
        const created = await apiCreateDriver({ ...form, driver_no: no });
        setDrivers(prev => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err: unknown) { setErrors({ _: err instanceof Error ? err.message : 'Save failed' }); }
    finally { setSaving(false); }
  };

  const toggleStatus = async (d: Driver) => {
    const s = d.status === 'active' ? 'inactive' : 'active';
    await apiToggleDriver(d.id, s);
    setDrivers(prev => prev.map(x => x.id === d.id ? { ...x, status: s } : x));
  };

  const set = (k: string, v: string | number) => setForm(prev => ({ ...prev, [k]: v }));
  const counts = { all: drivers.length, active: drivers.filter(d=>d.status==='active').length, inactive: drivers.filter(d=>d.status==='inactive').length, licExp: drivers.filter(licExpiring).length };

  if (loading) return <div className="flex items-center justify-center h-64"><span className="inline-block w-8 h-8 border-4 border-[#1a2e4a] border-t-transparent rounded-full animate-spin"/></div>;
  if (error)   return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm">⚠ {error}</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1a2e4a]">Driver Management</h1>
          <p className="text-gray-500 text-sm mt-0.5">Register and manage tricycle drivers in Naujan.</p>
        </div>
        <div className="flex gap-2">
          <button className="inline-flex items-center gap-1.5 border border-gray-300 bg-white text-gray-600 px-3 py-2 rounded-lg text-xs font-semibold"><FaDownload size={11}/> Export</button>
          <button onClick={openAdd} className="btn-primary text-xs py-2 px-4"><FaPlus size={11}/> Register Driver</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {[{ label:'All Drivers', val:counts.all, cls:'bg-white border-gray-200 text-gray-700' },
          { label:'Active',      val:counts.active, cls:'bg-green-50 border-green-200 text-green-700' },
          { label:'Inactive',    val:counts.inactive, cls:'bg-gray-50 border-gray-200 text-gray-500' },
          { label:'Lic. Expiring', val:counts.licExp, cls:'bg-amber-50 border-amber-200 text-amber-700' },
        ].map(c=>(
          <div key={c.label} className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${c.cls}`}>
            {c.label} <span className="font-bold">{c.val}</span>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12}/>
          <input className="input-field pl-9 text-sm py-2" placeholder="Search by name, driver no. or license…"
            value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/>
        </div>
        <div className="flex items-center gap-2">
          <FaFilter className="text-gray-400" size={12}/>
          <select className="input-field text-sm py-2 w-36 bg-white" value={statusF} onChange={e=>{setStatusF(e.target.value);setPage(1);}}>
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-[#f4f6f9]">
          <span className="text-xs text-gray-500 font-medium">Showing {paginated.length} of {filtered.length} drivers</span>
          <span className="text-xs text-gray-400">Page {page} of {totalPages||1}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#f4f6f9] border-b border-gray-100">
              <tr>
                {['Driver No.','Name','License No.','License Expiry','Linked Operator','Status','Actions'].map(h=>(
                  <th key={h} className="text-left text-xs text-gray-500 font-semibold px-5 py-3 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginated.length===0 ? (
                <tr><td colSpan={7} className="text-center py-14 text-gray-400 text-sm">No drivers found.</td></tr>
              ) : paginated.map(d=>{
                const expiring = licExpiring(d);
                const expired  = licExpired(d);
                return (
                  <tr key={d.id} className={`hover:bg-[#f9fafb] transition-colors ${expired?'border-l-4 border-l-red-400':expiring?'border-l-4 border-l-amber-400':''}`}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-[#1a2e4a]">{d.driver_no}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#1a2e4a] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {d.first_name[0]}{d.last_name[0]}
                        </div>
                        <div>
                          <p className="font-semibold text-xs text-[#1a2e4a] whitespace-nowrap">{d.first_name} {d.last_name}</p>
                          <p className="text-gray-400 text-xs">{d.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-gray-600 text-xs font-mono">{d.license_no}</td>
                    <td className="px-5 py-3 text-xs whitespace-nowrap">
                      <span className={expired?'text-red-600 font-semibold':expiring?'text-amber-600 font-semibold':'text-gray-500'}>
                        {new Date(d.license_expiry).toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'numeric'})}
                        {expired?' ⚠':expiring?' ⚡':''}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-600 text-xs whitespace-nowrap">{d.operator_name ?? getOpName(d.operator_id)}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${d.status==='active'?'bg-green-100 text-green-700':'bg-gray-100 text-gray-500'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${d.status==='active'?'bg-green-500':'bg-gray-400'}`}/>{d.status}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={()=>setViewItem(d)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700" title="View"><FaEye size={13}/></button>
                        <button onClick={()=>openEdit(d)} className="p-1.5 rounded hover:bg-blue-50 text-blue-500 hover:text-blue-700" title="Edit"><FaEdit size={13}/></button>
                        <button onClick={()=>toggleStatus(d)}
                          className={`p-1.5 rounded transition-colors ${d.status==='active'?'hover:bg-red-50 text-red-400 hover:text-red-600':'hover:bg-green-50 text-green-500 hover:text-green-700'}`}
                          title={d.status==='active'?'Deactivate':'Activate'}>
                          {d.status==='active'?<FaBan size={13}/>:<FaCheckCircle size={13}/>}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalPages>1&&(
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 bg-[#f4f6f9]">
            <span className="text-xs text-gray-500">{filtered.length} total</span>
            <div className="flex gap-1">
              <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1} className="px-3 py-1.5 text-xs rounded border border-gray-200 bg-white disabled:opacity-40 hover:bg-[#1a2e4a] hover:text-white transition-all">← Prev</button>
              {Array.from({length:totalPages},(_,i)=>i+1).map(p=>(
                <button key={p} onClick={()=>setPage(p)} className={`px-3 py-1.5 text-xs rounded border transition-all ${p===page?'bg-[#1a2e4a] text-white border-[#1a2e4a]':'border-gray-200 bg-white hover:bg-gray-100'}`}>{p}</button>
              ))}
              <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages} className="px-3 py-1.5 text-xs rounded border border-gray-200 bg-white disabled:opacity-40 hover:bg-[#1a2e4a] hover:text-white transition-all">Next →</button>
            </div>
          </div>
        )}
      </div>

      {viewItem&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4">
              <h3 className="text-white font-bold text-sm">Driver Details</h3>
              <button onClick={()=>setViewItem(null)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 space-y-2">
              <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
                <div className="w-14 h-14 rounded-full bg-[#1a2e4a] flex items-center justify-center text-white text-xl font-bold">{viewItem.first_name[0]}{viewItem.last_name[0]}</div>
                <div>
                  <p className="font-bold text-[#1a2e4a] text-lg">{viewItem.first_name} {viewItem.middle_name} {viewItem.last_name}</p>
                  <p className="text-xs font-mono text-gray-500">{viewItem.driver_no}</p>
                </div>
              </div>
              {[
                {label:'Email',          value:viewItem.email},
                {label:'Phone',          value:viewItem.phone},
                {label:'Address',        value:viewItem.address},
                {label:'License No.',    value:viewItem.license_no},
                {label:'License Expiry', value:new Date(viewItem.license_expiry).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})},
                {label:'Linked Operator',value:viewItem.operator_name??getOpName(viewItem.operator_id)},
                {label:'Registered',     value:new Date(viewItem.registered_at).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})},
              ].map(r=>(
                <div key={r.label} className="flex justify-between py-1.5 border-b border-gray-50 text-sm">
                  <span className="text-gray-500 font-medium">{r.label}</span>
                  <span className="text-[#1a2e4a] font-semibold text-right">{r.value}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button onClick={()=>setViewItem(null)} className="btn-outline text-sm px-5 py-2">Close</button>
              <button onClick={()=>{openEdit(viewItem);setViewItem(null);}} className="btn-primary text-sm px-5 py-2">Edit</button>
            </div>
          </div>
        </div>
      )}

      {modalOpen&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4 sticky top-0">
              <h3 className="text-white font-bold text-sm">{editItem?'Edit Driver':'Register New Driver'}</h3>
              <button onClick={()=>setModalOpen(false)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 space-y-4">
              {errors._&&<p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg">{errors._}</p>}
              <div className="grid grid-cols-2 gap-4">
                {(['first_name','last_name'] as const).map(k=>(
                  <div key={k}>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">{k==='first_name'?'First Name':'Last Name'}</label>
                    <input className={`input-field text-sm py-2 ${errors[k]?'border-red-400':''}`} value={form[k]} onChange={e=>set(k,e.target.value)}/>
                    {errors[k]&&<p className="text-red-500 text-xs mt-0.5">{errors[k]}</p>}
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Middle Name</label>
                <input className="input-field text-sm py-2" value={form.middle_name} onChange={e=>set('middle_name',e.target.value)}/>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Email</label>
                <input type="email" className={`input-field text-sm py-2 ${errors.email?'border-red-400':''}`} value={form.email} onChange={e=>set('email',e.target.value)}/>
                {errors.email&&<p className="text-red-500 text-xs mt-0.5">{errors.email}</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Phone</label>
                  <input className={`input-field text-sm py-2 ${errors.phone?'border-red-400':''}`} value={form.phone} onChange={e=>set('phone',e.target.value)}/>
                  {errors.phone&&<p className="text-red-500 text-xs mt-0.5">{errors.phone}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Barangay</label>
                  <select className="input-field text-sm py-2 bg-white" value={form.address} onChange={e=>set('address',e.target.value)}>
                    <option value="">— Select —</option>
                    {BARANGAYS.map(b=><option key={b} value={`Brgy. ${b}, Naujan`}>Brgy. {b}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">License No.</label>
                  <input className={`input-field text-sm py-2 ${errors.license_no?'border-red-400':''}`} value={form.license_no} onChange={e=>set('license_no',e.target.value)} placeholder="N01-XX-XXXXXX"/>
                  {errors.license_no&&<p className="text-red-500 text-xs mt-0.5">{errors.license_no}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">License Expiry</label>
                  <input type="date" className={`input-field text-sm py-2 ${errors.license_expiry?'border-red-400':''}`} value={form.license_expiry} onChange={e=>set('license_expiry',e.target.value)}/>
                  {errors.license_expiry&&<p className="text-red-500 text-xs mt-0.5">{errors.license_expiry}</p>}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Linked Operator</label>
                <select className={`input-field text-sm py-2 bg-white ${errors.operator_id?'border-red-400':''}`}
                  value={form.operator_id||''} onChange={e=>set('operator_id',Number(e.target.value))}>
                  <option value="">— Select Operator —</option>
                  {operators.map(o=><option key={o.id} value={o.id}>{o.first_name} {o.last_name} ({o.operator_no})</option>)}
                </select>
                {errors.operator_id&&<p className="text-red-500 text-xs mt-0.5">{errors.operator_id}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Status</label>
                <select className="input-field text-sm py-2 bg-white" value={form.status} onChange={e=>set('status',e.target.value)}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={()=>setModalOpen(false)} className="btn-outline text-sm px-5 py-2">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary text-sm px-5 py-2 disabled:opacity-60">
                {saving?<span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"/>:(editItem?'Save Changes':'Register Driver')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Drivers;
