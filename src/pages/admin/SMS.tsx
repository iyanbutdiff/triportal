import { useEffect, useState } from 'react';
import { FaCommentAlt, FaPaperPlane, FaTimes, FaEye, FaRedo, FaFilter, FaSearch, FaInfoCircle } from 'react-icons/fa';
import {
  apiGetSmsLogs, apiGetPermits, apiGetOperators,
  apiSendSms, apiResendSms,
  type SmsLog, type Permit, type Operator,
} from '../../api/client';

type TabFilter = 'all'|'sent'|'failed'|'pending';
type MsgType   = 'expiry_reminder'|'renewal_notice'|'payment_confirmation';

const typeStyle: Record<string,string> = {
  expiry_reminder:'bg-amber-100 text-amber-700',
  renewal_notice:'bg-blue-100 text-blue-700',
  payment_confirmation:'bg-green-100 text-green-700',
  custom:'bg-gray-100 text-gray-600',
};
const statusStyle: Record<string,string> = {
  sent:'bg-green-100 text-green-700', failed:'bg-red-100 text-red-600',
  pending:'bg-amber-100 text-amber-700', scheduled:'bg-blue-100 text-blue-700',
};

const TEMPLATES: Record<MsgType,string> = {
  expiry_reminder:      'Your tricycle permit [PERMIT_NO] is expiring on [DATE]. Please visit the BPLD office to renew. - Naujan BPLD',
  renewal_notice:       'Your tricycle permit [PERMIT_NO] has EXPIRED. Please renew immediately to avoid penalties. - Naujan BPLD',
  payment_confirmation: 'Payment of ₱[AMOUNT] received for permit [PERMIT_NO]. Reference: [REF_NO]. Thank you! - Naujan BPLD',
};

const tabs: TabFilter[] = ['all','sent','failed','pending'];

const SMS = () => {
  const [logs,      setLogs]      = useState<SmsLog[]>([]);
  const [permits,   setPermits]   = useState<Permit[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [typeFilter,setTypeFilter]= useState('all');
  const [search,    setSearch]    = useState('');
  const [composeOpen,setComposeOpen] = useState(false);
  const [viewItem,  setViewItem]  = useState<SmsLog|null>(null);
  const [sending,   setSending]   = useState(false);
  const [banner,    setBanner]    = useState('');

  const [cTo,   setCTo]   = useState('');
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<MsgType>('expiry_reminder');
  const [cMsg,  setCMsg]  = useState(TEMPLATES.expiry_reminder);
  const [cErrors,setCErrors] = useState<Record<string,string>>({});

  const load = async () => {
    try {
      const [l, p, ops] = await Promise.all([apiGetSmsLogs(), apiGetPermits(), apiGetOperators()]);
      setLogs(l); setPermits(p); setOperators(ops);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const expiring = permits.filter(p => p.status === 'expiring_soon');
  const expired  = permits.filter(p => p.status === 'expired');

  const filtered = logs
    .filter(l => activeTab==='all' || l.status===activeTab)
    .filter(l => typeFilter==='all' || l.type===typeFilter)
    .filter(l => `${l.recipient} ${l.phone}`.toLowerCase().includes(search.toLowerCase()));

  const tabCount = (t: TabFilter) => t==='all' ? logs.length : logs.filter(l=>l.status===t).length;
  const deliveryRate = logs.length ? Math.round((logs.filter(l=>l.status==='sent').length / logs.length)*100) : 0;

  const handleTypeChange = (t: MsgType) => { setCType(t); setCMsg(TEMPLATES[t]); };

  const validateCompose = () => {
    const e: Record<string,string> = {};
    if (!cTo.match(/^09\d{9}$/)) e.cTo = 'Enter valid PH number (09XXXXXXXXX)';
    if (!cName.trim()) e.cName = 'Enter recipient name';
    if (!cMsg.trim())  e.cMsg  = 'Message cannot be empty';
    setCErrors(e);
    return !Object.keys(e).length;
  };

  const sendSMS = async () => {
    if (!validateCompose()) return;
    setSending(true);
    try {
      const created = await apiSendSms({ recipient:cName, phone:cTo, message:cMsg, type:cType, status:'sent' });
      setLogs(prev => [created, ...prev]);
      setComposeOpen(false);
      setBanner(`SMS sent to ${cName} (${cTo})`);
      setTimeout(()=>setBanner(''),3000);
      setCTo(''); setCName(''); setCMsg(TEMPLATES.expiry_reminder); setCType('expiry_reminder');
    } catch (err: unknown) { setCErrors({cMsg: err instanceof Error ? err.message : 'Send failed'}); }
    finally { setSending(false); }
  };

  const sendBulk = async (type: 'expiring'|'expired') => {
    const targets = type==='expiring' ? expiring : expired;
    if (!targets.length) return;
    setSending(true);
    try {
      const created: SmsLog[] = [];
      for (const p of targets) {
        const op = operators.find(o => o.id === p.operator_id);
        if (!op) continue;
        const msg = type==='expiring'
          ? TEMPLATES.expiry_reminder.replace('[PERMIT_NO]',p.permit_no).replace('[DATE]',new Date(p.expiry_date).toLocaleDateString('en-PH'))
          : TEMPLATES.renewal_notice.replace('[PERMIT_NO]',p.permit_no);
        const log = await apiSendSms({
          recipient:`${op.first_name} ${op.last_name}`,
          phone:op.phone,
          message:msg,
          type: type==='expiring' ? 'expiry_reminder' : 'renewal_notice',
          status:'sent',
          operator_id:op.id,
          permit_no:p.permit_no,
        });
        created.push(log);
      }
      setLogs(prev => [...created, ...prev]);
      setBanner(`${created.length} SMS message(s) sent successfully.`);
      setTimeout(()=>setBanner(''),3000);
    } finally { setSending(false); }
  };

  const resend = async (l: SmsLog) => {
    await apiResendSms(l.id);
    setLogs(prev => prev.map(x => x.id===l.id ? {...x,status:'sent'} : x));
  };

  if (loading) return <div className="flex items-center justify-center h-64"><span className="inline-block w-8 h-8 border-4 border-[#1a2e4a] border-t-transparent rounded-full animate-spin"/></div>;
  if (error)   return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm">⚠ {error}</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1a2e4a]">SMS Notifications</h1>
          <p className="text-gray-500 text-sm mt-0.5">Send permit reminders and notifications via SMS API.</p>
        </div>
        <button onClick={()=>setComposeOpen(true)} className="btn-primary text-xs py-2 px-4">
          <FaPaperPlane size={11}/> Compose SMS
        </button>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-3.5 flex items-start gap-3">
        <FaInfoCircle className="text-blue-500 flex-shrink-0 mt-0.5" size={15}/>
        <p className="text-xs text-blue-700">
          Configure your SMS provider API key in <strong>Settings → SMS / API</strong>.
          All messages are logged here for audit purposes.
        </p>
      </div>

      {banner && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-5 py-3 flex items-center gap-2 text-green-700 text-sm font-semibold">
          <FaCommentAlt size={13}/> {banner}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label:'Total Sent',    value:tabCount('sent'),    cls:'bg-white border-gray-100' },
          { label:'Failed',        value:tabCount('failed'),  cls:'bg-red-50 border-red-100' },
          { label:'Pending',       value:tabCount('pending'), cls:'bg-amber-50 border-amber-100' },
          { label:'Delivery Rate', value:`${deliveryRate}%`,  cls:'bg-green-50 border-green-100' },
        ].map(c=>(
          <div key={c.label} className={`rounded-xl border shadow-sm p-5 ${c.cls}`}>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">{c.label}</p>
            <p className="text-3xl font-extrabold text-[#1a2e4a]">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-amber-200 shadow-sm p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-bold text-[#1a2e4a] text-sm">Send Expiry Reminders</p>
              <p className="text-xs text-gray-500 mt-1">Remind operators with permits expiring within 30 days.</p>
              <p className="text-xs text-amber-700 font-semibold mt-2">{expiring.length} permit(s) expiring soon</p>
            </div>
            <button onClick={()=>sendBulk('expiring')} disabled={sending||expiring.length===0}
              className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ml-4 flex-shrink-0">
              <FaPaperPlane size={10}/> Send to {expiring.length}
            </button>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-red-200 shadow-sm p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-bold text-[#1a2e4a] text-sm">Send Expired Notices</p>
              <p className="text-xs text-gray-500 mt-1">Notify operators with expired permits to renew immediately.</p>
              <p className="text-xs text-red-600 font-semibold mt-2">{expired.length} permit(s) expired</p>
            </div>
            <button onClick={()=>sendBulk('expired')} disabled={sending||expired.length===0}
              className="inline-flex items-center gap-1.5 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ml-4 flex-shrink-0">
              <FaPaperPlane size={10}/> Send to {expired.length}
            </button>
          </div>
        </div>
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
            <select className="input-field text-xs py-1.5 w-40 bg-white" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}>
              <option value="all">All Types</option>
              <option value="expiry_reminder">Expiry Reminder</option>
              <option value="renewal_notice">Renewal Notice</option>
              <option value="payment_confirmation">Payment Confirmation</option>
            </select>
            <div className="relative">
              <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={11}/>
              <input className="input-field text-xs py-1.5 pl-7 w-40" placeholder="Search recipient…"
                value={search} onChange={e=>setSearch(e.target.value)}/>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f6f9] border-b border-gray-100">
              <tr>
                {['Recipient','Contact No.','Type','Message Preview','Status','Sent At','Actions'].map(h=>(
                  <th key={h} className="text-left text-gray-500 font-semibold px-5 py-2.5 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length===0 ? (
                <tr><td colSpan={7} className="text-center py-14 text-gray-400">No SMS logs found.</td></tr>
              ) : filtered.map(l=>(
                <tr key={l.id} className="hover:bg-[#f9fafb] transition-colors">
                  <td className="px-5 py-3 font-semibold text-[#1a2e4a] whitespace-nowrap">{l.recipient}</td>
                  <td className="px-5 py-3 text-gray-600 font-mono">{l.phone}</td>
                  <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${typeStyle[l.type]}`}>{l.type.replace(/_/g,' ')}</span></td>
                  <td className="px-5 py-3 text-gray-500 max-w-[200px] truncate">{l.message}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusStyle[l.status]}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70"/>{l.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-gray-500 whitespace-nowrap">
                    {l.sent_at ? new Date(l.sent_at).toLocaleString('en-PH',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={()=>setViewItem(l)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700" title="View"><FaEye size={12}/></button>
                      {l.status==='failed'&&(
                        <button onClick={()=>resend(l)} className="p-1.5 rounded hover:bg-green-50 text-green-500 hover:text-green-700" title="Resend"><FaRedo size={12}/></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {viewItem&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4">
              <h3 className="text-white font-bold text-sm">SMS Details</h3>
              <button onClick={()=>setViewItem(null)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 space-y-3">
              {[
                {label:'Recipient', value:viewItem.recipient},
                {label:'Phone',     value:viewItem.phone},
                {label:'Type',      value:viewItem.type.replace(/_/g,' ')},
                {label:'Status',    value:viewItem.status},
                {label:'Sent At',   value:viewItem.sent_at ? new Date(viewItem.sent_at).toLocaleString('en-PH') : '—'},
              ].map(r=>(
                <div key={r.label} className="flex justify-between py-1.5 border-b border-gray-50 text-sm">
                  <span className="text-gray-500 font-medium">{r.label}</span>
                  <span className="text-[#1a2e4a] font-semibold capitalize">{r.value}</span>
                </div>
              ))}
              <div className="mt-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Message</p>
                <div className="bg-[#f4f6f9] rounded-lg p-3 text-sm text-gray-700 leading-relaxed">{viewItem.message}</div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button onClick={()=>setViewItem(null)} className="btn-outline text-sm px-5 py-2">Close</button>
            </div>
          </div>
        </div>
      )}

      {composeOpen&&(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4">
              <h3 className="text-white font-bold text-sm">Compose SMS</h3>
              <button onClick={()=>setComposeOpen(false)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Recipient Name</label>
                  <input className={`input-field text-sm py-2 ${cErrors.cName?'border-red-400':''}`}
                    value={cName} onChange={e=>setCName(e.target.value)} placeholder="Juan Dela Cruz"/>
                  {cErrors.cName&&<p className="text-red-500 text-xs mt-0.5">{cErrors.cName}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Mobile Number</label>
                  <input className={`input-field text-sm py-2 ${cErrors.cTo?'border-red-400':''}`}
                    value={cTo} onChange={e=>setCTo(e.target.value)} placeholder="09XXXXXXXXX"/>
                  {cErrors.cTo&&<p className="text-red-500 text-xs mt-0.5">{cErrors.cTo}</p>}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Message Type</label>
                <select className="input-field text-sm py-2 bg-white" value={cType}
                  onChange={e=>handleTypeChange(e.target.value as MsgType)}>
                  <option value="expiry_reminder">Expiry Reminder</option>
                  <option value="renewal_notice">Renewal Notice</option>
                  <option value="payment_confirmation">Payment Confirmation</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Message <span className="text-gray-400 normal-case font-normal">(editable)</span></label>
                <textarea className={`input-field text-sm py-2 resize-none ${cErrors.cMsg?'border-red-400':''}`}
                  rows={4} value={cMsg} onChange={e=>setCMsg(e.target.value)}/>
                {cErrors.cMsg&&<p className="text-red-500 text-xs mt-0.5">{cErrors.cMsg}</p>}
                <p className="text-xs text-gray-400 mt-1">{cMsg.length} characters</p>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={()=>setComposeOpen(false)} className="btn-outline text-sm px-5 py-2">Cancel</button>
              <button onClick={sendSMS} disabled={sending} className="btn-primary text-sm px-5 py-2 disabled:opacity-60">
                {sending
                  ? <><span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"/> Sending…</>
                  : <><FaPaperPlane size={11}/> Send SMS</>
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SMS;
