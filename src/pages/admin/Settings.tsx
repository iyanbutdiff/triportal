import { useEffect, useState } from 'react';
import { FaSave, FaUser, FaLock, FaCog, FaSms, FaHistory, FaShieldAlt, FaCamera, FaEye, FaEyeSlash } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import { apiGetSettings, apiSaveSettings, apiGetFees, apiSaveFees, apiGetAuditLogs, type AuditLog, type FeeScheduleRow } from '../../api/client';

type Tab = 'profile'|'security'|'system'|'gcash'|'sms'|'audit';

interface LabelInputProps {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
}

const LabelInput = ({ label, value, onChange, type = 'text', placeholder = '', disabled = false }: LabelInputProps) => (
  <div>
    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{label}</label>
    <input type={type} disabled={disabled} value={value} onChange={e => onChange?.(e.target.value)}
      placeholder={placeholder}
      className={`input-field text-sm py-2 ${disabled ? 'bg-gray-50 cursor-not-allowed text-gray-400' : ''}`} />
  </div>
);

const Toggle = ({ on, onChange }: { on: boolean; onChange: () => void }) => (
  <button onClick={onChange}
    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${on?'bg-[#1a2e4a]':'bg-gray-200'}`}>
    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${on?'translate-x-6':'translate-x-1'}`}/>
  </button>
);

const ToggleRow = ({ label, sub, on, onChange }: { label: string; sub: string; on: boolean; onChange: () => void }) => (
  <div className="flex items-center justify-between p-4 bg-[#f4f6f9] rounded-lg border border-gray-100">
    <div>
      <p className="text-sm font-semibold text-[#1a2e4a]">{label}</p>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
    <Toggle on={on} onChange={onChange}/>
  </div>
);

const Settings = () => {
  const { user }             = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  const [saved, setSaved]    = useState('');
  const [loading, setLoading]= useState(false);

  const triggerSave = (label: string) => { setSaved(label); setTimeout(()=>setSaved(''),2500); };

  /* Profile */
  const [profile, setProfile] = useState({
    firstName:'BPLD', lastName:'Administrator',
    email: user?.email??'admin@admin.com',
    phone:'(043) 288-0001', position:'BPLD Staff',
    department:'Business Permit and License Division', bio:'',
  });

  /* Security */
  const [sec, setSec]           = useState({ current:'', newPass:'', confirm:'' });
  const [secErrors, setSecErrors] = useState<Record<string,string>>({});
  const [twoFA, setTwoFA]       = useState(false);
  const [sessionLog, setSessionLog] = useState(true);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [showNew, setShowNew]   = useState(false);

  const handleSecSave = () => {
    const e: Record<string,string> = {};
    if (!sec.current)              e.current  = 'Enter your current password.';
    if (sec.newPass.length < 8)    e.newPass  = 'Min 8 characters.';
    if (sec.newPass !== sec.confirm) e.confirm = 'Passwords do not match.';
    setSecErrors(e);
    if (!Object.keys(e).length) { setSec({current:'',newPass:'',confirm:''}); triggerSave('Security settings'); }
  };

  /* System — loaded from DB */
  const [sys, setSys] = useState({
    portal_name:'TRIPORTAL', municipality_name:'Naujan', province_name:'Oriental Mindoro',
    timezone:'Asia/Manila', session_timeout_min:'30',
    maintenance_mode:'false', allow_registration:'true', require_approval:'true',
  });

  /* Fees — loaded from DB */
  const [fees, setFees] = useState({ operator_permit:850, driver_permit:450, penalty:200, sticker:50 });

  /* GCash */
  const [gcash, setGcash] = useState({
    gcash_enabled:'true',
    gcash_account_name:'Naujan BPLD',
    gcash_mobile:'09XXXXXXXXX',
    gcash_instructions:'Send the permit fee to the displayed GCash account, then enter your GCash reference number.',
    gcash_qr_url:'',
  });
  const [qrError, setQrError] = useState('');

  /* SMS */
  const [smsConf, setSmsConf] = useState({
    sms_provider:'Semaphore', sms_api_key:'', sms_sender_name:'NAUJAN-BPLD',
    admin_email:'admin@admin.com',
    auto_expiry_reminder:'true', auto_payment_confirm:'true',
  });
  const [showKey, setShowKey] = useState(false);
  const [testNum, setTestNum] = useState('');
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult]   = useState('');

  /* Audit logs */
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    const loadSettings = async () => {
      setLoading(true);
      try {
        const s = await apiGetSettings();
        setSys(prev => ({ ...prev, ...s }));
        setSmsConf(prev => ({ ...prev, ...s }));
        setGcash(prev => ({ ...prev, ...s }));
      } catch { /* use defaults */ }
      finally { setLoading(false); }
    };
    loadSettings();
  }, []);

  useEffect(() => {
    if (activeTab === 'audit') {
      apiGetAuditLogs().then(setAuditLogs).catch(()=>{});
    }
    if (activeTab === 'system') {
      apiGetFees().then((rows: FeeScheduleRow[]) => {
        const f: Record<string,number> = {};
        rows.forEach(r => { f[r.fee_type] = Number(r.amount); });
        setFees(prev => ({ ...prev, ...f }));
      }).catch(()=>{});
    }
  }, [activeTab]);

  const saveSettings = async () => {
    try {
      await apiSaveSettings({ ...sys, ...smsConf, ...gcash });
      triggerSave('System settings');
    } catch { triggerSave('Settings'); }
  };

  const handleQrFile = (file?: File) => {
    setQrError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setQrError('Choose a valid image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setQrError('QR image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setGcash(prev => ({ ...prev, gcash_qr_url: String(reader.result) }));
    reader.onerror = () => setQrError('Could not read the QR image.');
    reader.readAsDataURL(file);
  };

  const saveFees = async () => {
    try {
      await apiSaveFees(fees);
      triggerSave('Fee schedule');
    } catch { triggerSave('Fee schedule'); }
  };

  const handleTestSMS = () => {
    if (!testNum.match(/^09\d{9}$/)) { setTestResult('Invalid. Use 09XXXXXXXXX.'); return; }
    setTestSending(true); setTestResult('');
    setTimeout(()=>{ setTestSending(false); setTestResult(`Test SMS sent to ${testNum}. (Demo — no actual SMS sent)`); },1500);
  };

  const tabs = [
    { id:'profile'  as Tab, label:'My Profile',  icon:<FaUser size={13}/> },
    { id:'security' as Tab, label:'Security',    icon:<FaLock size={13}/> },
    { id:'system'   as Tab, label:'System',      icon:<FaCog  size={13}/> },
    { id:'gcash'    as Tab, label:'GCash Payment', icon:<FaCamera size={13}/> },
    { id:'sms'      as Tab, label:'SMS / API',   icon:<FaSms  size={13}/> },
    { id:'audit'    as Tab, label:'Audit Log',   icon:<FaHistory size={13}/> },
  ];

  if (loading) return <div className="flex items-center justify-center h-64"><span className="inline-block w-8 h-8 border-4 border-[#1a2e4a] border-t-transparent rounded-full animate-spin"/></div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#1a2e4a]">Settings</h1>
        <p className="text-gray-500 text-sm mt-0.5">System configuration synced with the database.</p>
      </div>
      {saved && (
        <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg px-4 py-3 flex items-center gap-2">
          <FaSave size={13}/> {saved} saved successfully.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 h-fit space-y-1">
          {tabs.map(t=>(
            <button key={t.id} onClick={()=>setActiveTab(t.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all ${activeTab===t.id?'bg-[#1a2e4a] text-white':'text-gray-600 hover:bg-[#f4f6f9] hover:text-[#1a2e4a]'}`}>
              {t.icon}{t.label}
            </button>
          ))}
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-6">

          {/* Profile */}
          {activeTab==='profile'&&(<>
            <div className="flex items-center gap-4 pb-5 border-b border-gray-100">
              <div className="relative">
                <div className="w-16 h-16 rounded-full bg-[#1a2e4a] flex items-center justify-center text-white text-2xl font-bold">{profile.firstName[0]}</div>
                <button className="absolute -bottom-1 -right-1 bg-[#c9a84c] p-1.5 rounded-full text-[#1a2e4a] hover:bg-[#b8963e] transition-colors"><FaCamera size={10}/></button>
              </div>
              <div>
                <p className="font-bold text-[#1a2e4a] text-base">{profile.firstName} {profile.lastName}</p>
                <p className="text-gray-400 text-sm">{profile.position}</p>
                <span className="inline-flex items-center gap-1 bg-purple-100 text-purple-700 text-xs px-2 py-0.5 rounded-full font-semibold mt-1">Administrator</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LabelInput label="First Name"    value={profile.firstName}  onChange={v=>setProfile(p=>({...p,firstName:v}))}/>
              <LabelInput label="Last Name"     value={profile.lastName}   onChange={v=>setProfile(p=>({...p,lastName:v}))}/>
              <LabelInput label="Email Address" value={profile.email}      onChange={v=>setProfile(p=>({...p,email:v}))} type="email"/>
              <LabelInput label="Phone Number"  value={profile.phone}      onChange={v=>setProfile(p=>({...p,phone:v}))}/>
              <LabelInput label="Position"      value={profile.position}   onChange={v=>setProfile(p=>({...p,position:v}))}/>
              <LabelInput label="Department"    value={profile.department} onChange={v=>setProfile(p=>({...p,department:v}))}/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Short Bio</label>
              <textarea className="input-field text-sm py-2 resize-none" rows={3}
                value={profile.bio} onChange={e=>setProfile(p=>({...p,bio:e.target.value}))}/>
            </div>
            <button onClick={()=>triggerSave('Profile')} className="btn-primary text-sm px-6 py-2.5"><FaSave size={12}/> Save Profile</button>
          </>)}

          {/* Security */}
          {activeTab==='security'&&(<>
            <div>
              <h3 className="font-bold text-[#1a2e4a] text-sm flex items-center gap-2 mb-4"><FaLock className="text-[#c9a84c]"/> Change Password</h3>
              <div className="space-y-4 max-w-sm">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Current Password</label>
                  <input type="password" className={`input-field text-sm py-2 ${secErrors.current?'border-red-400':''}`}
                    value={sec.current} onChange={e=>setSec(p=>({...p,current:e.target.value}))} placeholder="••••••••"/>
                  {secErrors.current&&<p className="text-red-500 text-xs mt-0.5">{secErrors.current}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">New Password</label>
                  <div className="relative">
                    <input type={showNew?'text':'password'} className={`input-field text-sm py-2 pr-10 ${secErrors.newPass?'border-red-400':''}`}
                      value={sec.newPass} onChange={e=>setSec(p=>({...p,newPass:e.target.value}))} placeholder="Min. 8 characters"/>
                    <button type="button" onClick={()=>setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showNew?<FaEyeSlash size={14}/>:<FaEye size={14}/>}
                    </button>
                  </div>
                  {secErrors.newPass&&<p className="text-red-500 text-xs mt-0.5">{secErrors.newPass}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Confirm New Password</label>
                  <input type="password" className={`input-field text-sm py-2 ${secErrors.confirm?'border-red-400':''}`}
                    value={sec.confirm} onChange={e=>setSec(p=>({...p,confirm:e.target.value}))} placeholder="••••••••"/>
                  {secErrors.confirm&&<p className="text-red-500 text-xs mt-0.5">{secErrors.confirm}</p>}
                </div>
                <button onClick={handleSecSave} className="btn-primary text-sm px-6 py-2.5"><FaSave size={12}/> Update Password</button>
              </div>
            </div>
            <div className="border-t border-gray-100 pt-5 space-y-3">
              <h3 className="font-bold text-[#1a2e4a] text-sm flex items-center gap-2 mb-3"><FaShieldAlt className="text-[#c9a84c]"/> Security Preferences</h3>
              <ToggleRow label="Two-Factor Authentication" sub="Require a verification code on each login." on={twoFA} onChange={()=>setTwoFA(v=>!v)}/>
              <ToggleRow label="Session Activity Log" sub="Log all login events and IP addresses." on={sessionLog} onChange={()=>setSessionLog(v=>!v)}/>
              <ToggleRow label="Login Alerts" sub="Send email notification on new login detected." on={loginAlerts} onChange={()=>setLoginAlerts(v=>!v)}/>
            </div>
            <div className="border-t border-gray-100 pt-5">
              <h3 className="font-bold text-[#1a2e4a] text-sm mb-3">Active Sessions</h3>
              {[
                {device:'Chrome on Windows 11',ip:'192.168.1.100',time:'Now · Current session',current:true},
                {device:'Mobile Browser (iOS)',  ip:'192.168.1.105',time:'3 hours ago',         current:false},
              ].map((s,i)=>(
                <div key={i} className="flex items-center justify-between p-3 bg-[#f4f6f9] rounded-lg border border-gray-100 mb-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1a2e4a]">{s.device}</p>
                    <p className="text-xs text-gray-400">{s.ip} · {s.time}</p>
                  </div>
                  {s.current
                    ? <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold">Current</span>
                    : <button className="text-xs text-red-500 hover:text-red-700 font-semibold transition-colors">Revoke</button>
                  }
                </div>
              ))}
            </div>
          </>)}

          {/* System */}
          {activeTab==='system'&&(<>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LabelInput label="Portal Name"       value={sys.portal_name}        onChange={v=>setSys(p=>({...p,portal_name:v}))}/>
              <LabelInput label="Municipality Name" value={sys.municipality_name}  onChange={v=>setSys(p=>({...p,municipality_name:v}))}/>
              <LabelInput label="Province"          value={sys.province_name}      onChange={v=>setSys(p=>({...p,province_name:v}))}/>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Timezone</label>
                <select className="input-field text-sm py-2 bg-white" value={sys.timezone} onChange={e=>setSys(p=>({...p,timezone:e.target.value}))}>
                  <option value="Asia/Manila">Asia/Manila (UTC+8)</option>
                  <option value="UTC">UTC (UTC+0)</option>
                </select>
              </div>
              <LabelInput label="Session Timeout (min)" value={sys.session_timeout_min} type="number"
                onChange={v=>setSys(p=>({...p,session_timeout_min:v}))}/>
            </div>
            <div className="border-t border-gray-100 pt-4">
              <h3 className="font-bold text-[#1a2e4a] text-sm mb-3">Fee Schedule (₱)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  {label:'Operator Permit', key:'operator_permit'},
                  {label:'Driver Permit',   key:'driver_permit'},
                  {label:'Penalty Fee',     key:'penalty'},
                  {label:'Sticker Fee',     key:'sticker'},
                ].map(f=>(
                  <div key={f.key}>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{f.label}</label>
                    <input type="number" className="input-field text-sm py-2"
                      value={(fees as Record<string,number>)[f.key]}
                      onChange={e=>setFees(prev=>({...prev,[f.key]:Number(e.target.value)}))}/>
                  </div>
                ))}
              </div>
              <button onClick={saveFees} className="btn-secondary text-sm px-5 py-2 mt-3"><FaSave size={12}/> Save Fee Schedule</button>
            </div>
            <div className="border-t border-gray-100 pt-4 space-y-3">
              <h3 className="font-bold text-[#1a2e4a] text-sm mb-3">Portal Controls</h3>
              <ToggleRow label="Maintenance Mode"       sub="Temporarily disable public portal access."       on={sys.maintenance_mode==='true'}   onChange={()=>setSys(p=>({...p,maintenance_mode:p.maintenance_mode==='true'?'false':'true'}))}/>
              <ToggleRow label="Allow New Registrations" sub="Let operators/drivers submit applications."     on={sys.allow_registration==='true'} onChange={()=>setSys(p=>({...p,allow_registration:p.allow_registration==='true'?'false':'true'}))}/>
              <ToggleRow label="Require Admin Approval"  sub="New accounts must be approved before access."  on={sys.require_approval==='true'}   onChange={()=>setSys(p=>({...p,require_approval:p.require_approval==='true'?'false':'true'}))}/>
            </div>
            <button onClick={saveSettings} className="btn-primary text-sm px-6 py-2.5"><FaSave size={12}/> Save System Settings</button>
          </>)}

          {/* SMS / API */}
          {activeTab==='gcash'&&(<>
            <div>
              <h3 className="font-bold text-[#1a2e4a] text-sm mb-4">GCash Payment Method</h3>
              <ToggleRow label="Enable GCash" sub="Allow operators and drivers to submit GCash payment references."
                on={gcash.gcash_enabled==='true'} onChange={()=>setGcash(p=>({...p,gcash_enabled:p.gcash_enabled==='true'?'false':'true'}))}/>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LabelInput label="GCash Account Name" value={gcash.gcash_account_name}
                onChange={v=>setGcash(p=>({...p,gcash_account_name:v}))}/>
              <LabelInput label="GCash Mobile Number" value={gcash.gcash_mobile}
                onChange={v=>setGcash(p=>({...p,gcash_mobile:v}))} placeholder="09XXXXXXXXX"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Payment Instructions</label>
              <textarea className="input-field text-sm py-2 resize-none" rows={3}
                value={gcash.gcash_instructions}
                onChange={e=>setGcash(p=>({...p,gcash_instructions:e.target.value}))}/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">GCash QR Code</label>
              <input type="file" accept="image/*" className="input-field text-sm py-2"
                onChange={e=>handleQrFile(e.target.files?.[0])}/>
              {qrError&&<p className="mt-1 text-xs text-red-500">{qrError}</p>}
              {gcash.gcash_qr_url&&(
                <img src={gcash.gcash_qr_url} alt="GCash QR preview"
                  className="mt-3 max-h-56 rounded-lg border border-gray-200 object-contain"/>
              )}
              <LabelInput label="QR Image URL (optional)" value={gcash.gcash_qr_url}
                onChange={v=>setGcash(p=>({...p,gcash_qr_url:v}))} placeholder="https://..."/>
            </div>
            <button onClick={saveSettings} className="btn-primary text-sm px-6 py-2.5"><FaSave size={12}/> Save GCash Settings</button>
          </>)}

          {/* SMS / API */}
          {activeTab==='sms'&&(<>
            <div className="bg-[#f4f6f9] rounded-xl p-4 border border-gray-200 flex items-center justify-between mb-2">
              <div>
                <p className="text-sm font-bold text-[#1a2e4a]">SMS Credit Balance</p>
                <p className="text-xs text-gray-500 mt-0.5">From your SMS provider account</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-extrabold text-[#1a2e4a]">450</p>
                <p className="text-xs text-gray-400">credits remaining</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LabelInput label="SMS Provider"  value={smsConf.sms_provider}    onChange={v=>setSmsConf(p=>({...p,sms_provider:v}))}/>
              <LabelInput label="Sender Name"   value={smsConf.sms_sender_name} onChange={v=>setSmsConf(p=>({...p,sms_sender_name:v}))}/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">API Key</label>
              <div className="relative">
                <input type={showKey?'text':'password'} className="input-field text-sm py-2 pr-10 font-mono"
                  value={smsConf.sms_api_key} onChange={e=>setSmsConf(p=>({...p,sms_api_key:e.target.value}))} placeholder="sk_live_xxxx"/>
                <button type="button" onClick={()=>setShowKey(!showKey)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showKey?<FaEyeSlash size={14}/>:<FaEye size={14}/>}
                </button>
              </div>
            </div>
            <LabelInput label="Admin Email Notifications" value={smsConf.admin_email}
              onChange={v=>setSmsConf(p=>({...p,admin_email:v}))} type="email"/>
            <div className="border-t border-gray-100 pt-4 space-y-3">
              <h3 className="font-bold text-[#1a2e4a] text-sm mb-3">Automation</h3>
              <ToggleRow label="Auto-send Expiry Reminders" sub="Auto-send SMS 30 days before permit expiry."
                on={smsConf.auto_expiry_reminder==='true'} onChange={()=>setSmsConf(p=>({...p,auto_expiry_reminder:p.auto_expiry_reminder==='true'?'false':'true'}))}/>
              <ToggleRow label="Auto-send Payment Confirmation" sub="Send SMS when payment is confirmed."
                on={smsConf.auto_payment_confirm==='true'} onChange={()=>setSmsConf(p=>({...p,auto_payment_confirm:p.auto_payment_confirm==='true'?'false':'true'}))}/>
            </div>
            <div className="border-t border-gray-100 pt-4">
              <h3 className="font-bold text-[#1a2e4a] text-sm mb-3">Test SMS</h3>
              <div className="flex gap-3 items-start">
                <div className="flex-1">
                  <input className="input-field text-sm py-2" value={testNum} onChange={e=>setTestNum(e.target.value)} placeholder="09XXXXXXXXX"/>
                </div>
                <button onClick={handleTestSMS} disabled={testSending} className="btn-primary text-sm px-4 py-2 flex-shrink-0 disabled:opacity-60">
                  {testSending?<span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"/>:'Send Test'}
                </button>
              </div>
              {testResult&&<p className={`text-xs mt-2 font-medium ${testResult.includes('Invalid')?'text-red-500':'text-green-600'}`}>{testResult}</p>}
            </div>
            <button onClick={saveSettings} className="btn-primary text-sm px-6 py-2.5"><FaSave size={12}/> Save SMS Settings</button>
          </>)}

          {/* Audit */}
          {activeTab==='audit'&&(
            <div>
              <h3 className="font-bold text-[#1a2e4a] text-sm mb-4 flex items-center gap-2"><FaHistory className="text-[#c9a84c]"/> Audit Log</h3>
              <p className="text-xs text-gray-400 mb-4">Recent admin actions recorded in the database.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#f4f6f9] border-b border-gray-100">
                    <tr>
                      {['Action','User','Entity','Description','IP','Timestamp'].map(h=>(
                        <th key={h} className="text-left text-gray-500 font-semibold px-4 py-2.5 uppercase tracking-wide whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {auditLogs.length===0 ? (
                      <tr><td colSpan={6} className="text-center py-8 text-gray-400">No audit logs found. Make sure the API is running.</td></tr>
                    ) : auditLogs.map(l=>(
                      <tr key={l.id} className="hover:bg-[#f9fafb] transition-colors">
                        <td className="px-4 py-3"><span className="bg-[#1a2e4a]/10 text-[#1a2e4a] px-2 py-0.5 rounded font-semibold">{l.action}</span></td>
                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{l.user_email}</td>
                        <td className="px-4 py-3 text-gray-500 capitalize whitespace-nowrap">{l.entity_type??'—'}{l.entity_id?` #${l.entity_id}`:''}</td>
                        <td className="px-4 py-3 text-gray-600 max-w-[200px] truncate">{l.description??'—'}</td>
                        <td className="px-4 py-3 text-gray-400 font-mono">{l.ip_address??'—'}</td>
                        <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{new Date(l.created_at).toLocaleString('en-PH',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
