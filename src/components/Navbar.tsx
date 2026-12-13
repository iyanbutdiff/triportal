import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaTruck, FaBars, FaTimes, FaLock, FaEnvelope,
  FaEye, FaEyeSlash, FaUserPlus, FaUser, FaSignOutAlt,
} from 'react-icons/fa';
import { getRoleHomePath, useAuth } from '../context/AuthContext';
import GoogleIcon from './GoogleIcon';

type ModalTab = 'signin' | 'signup';

const BARANGAYS = [
  'Poblacion','Bancuro','Buhangin','Nag-Iba','Tagumpay',
  'Mabini','Masagana','Matingain','Bucayao','Concepcion',
];

const Navbar = () => {
  const [menuOpen, setMenuOpen]   = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab]             = useState<ModalTab>('signin');
  const navigate                  = useNavigate();
  const { user, login, logout, isAuthenticated } = useAuth();

  /* ── Sign In state ── */
  const [siEmail, setSiEmail]     = useState('');
  const [siPass, setSiPass]       = useState('');
  const [siShowPass, setSiShowPass] = useState(false);
  const [siError, setSiError]     = useState('');
  const [siLoading, setSiLoading] = useState(false);

  /* ── Sign Up state ── */
  const [suRole, setSuRole]       = useState<'operator'|'driver'>('operator');
  const [suFirst, setSuFirst]     = useState('');
  const [suLast, setSuLast]       = useState('');
  const [suEmail, setSuEmail]     = useState('');
  const [suPhone, setSuPhone]     = useState('');
  const [suAddress, setSuAddress] = useState('');
  const [suRef, setSuRef]         = useState('');
  const [suPass, setSuPass]       = useState('');
  const [suConf, setSuConf]       = useState('');
  const [suShowPass, setSuShowPass] = useState(false);
  const [suErrors, setSuErrors]   = useState<Record<string,string>>({});
  const [suLoading, setSuLoading] = useState(false);
  const [suSuccess, setSuSuccess] = useState('');

  const scrollTo = (id: string): void => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const openModal = (t: ModalTab): void => {
    setSiEmail(''); setSiPass(''); setSiError(''); setSiShowPass(false);
    setSuFirst(''); setSuLast(''); setSuEmail(''); setSuPhone('');
    setSuAddress(''); setSuRef(''); setSuPass(''); setSuConf('');
    setSuErrors({}); setSuSuccess('');
    setTab(t); setMenuOpen(false); setModalOpen(true);
  };

  /* Sign In submit */
  const handleSignIn = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setSiError('');
    if (!siEmail || !siPass) { setSiError('Please enter your email and password.'); return; }
    setSiLoading(true);
    const result = await login(siEmail, siPass);
    setSiLoading(false);
    if (result.success) {
      const currentUser = JSON.parse(localStorage.getItem('triportal_user') || 'null');
      setModalOpen(false);
      if (currentUser?.role) navigate(getRoleHomePath(currentUser.role));
    }
    else setSiError(result.message);
  };

  const signOut = (): void => {
    logout();
    setMenuOpen(false);
    navigate('/');
  };

  /* Sign Up submit */
  const handleSignUp = (e: FormEvent): void => {
    e.preventDefault();
    const errs: Record<string,string> = {};
    if (!suFirst.trim())  errs.suFirst   = 'Required';
    if (!suLast.trim())   errs.suLast    = 'Required';
    if (!suEmail.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) errs.suEmail = 'Invalid email';
    if (!suPhone.trim())  errs.suPhone   = 'Required';
    if (!suAddress)       errs.suAddress = 'Select barangay';
    if (!suRef.trim())    errs.suRef     = suRole === 'operator' ? 'Plate no. required' : 'License no. required';
    if (suPass.length < 8) errs.suPass   = 'Min 8 characters';
    if (suPass !== suConf) errs.suConf   = 'Passwords do not match';
    setSuErrors(errs);
    if (Object.keys(errs).length) return;
    setSuLoading(true);
    setTimeout(() => {
      setSuLoading(false);
      setSuSuccess(`APP-${Math.floor(10000 + Math.random() * 90000)}`);
    }, 1000);
  };

  return (
    <>
      {/* ── NAVBAR ── */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#1a2e4a] border-b border-[#c9a84c] shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">

            <Link to="/" className="flex items-center gap-2">
              <div className="bg-[#c9a84c] p-1.5 rounded">
                <FaTruck className="text-[#1a2e4a] text-base" />
              </div>
              <div>
                <span className="text-white font-extrabold text-lg tracking-widest">TRIPORTAL</span>
                <span className="hidden sm:block text-[#c9a84c] text-xs font-medium tracking-wide -mt-1">Naujan MBPLD</span>
              </div>
            </Link>

            <div className="hidden md:flex items-center gap-7">
              {['home','about','services','contact'].map(id => (
                <button key={id} onClick={() => scrollTo(id)}
                  className="text-gray-300 hover:text-[#c9a84c] text-sm font-medium capitalize transition-colors">
                  {id}
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-3">
              {isAuthenticated && user ? (
                <>
                  <button onClick={() => navigate(getRoleHomePath(user.role))}
                    className="flex items-center gap-2 rounded-lg border border-[#c9a84c]/50 bg-white/10 px-3 py-1.5 text-left hover:bg-white/15 transition-colors">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c9a84c] text-[#1a2e4a]"><FaUser size={13}/></span>
                    <span>
                      <span className="block text-sm font-semibold text-white leading-tight">{user.name}</span>
                      <span className="block text-[10px] uppercase tracking-wider text-[#c9a84c]">{user.role} · Dashboard</span>
                    </span>
                  </button>
                  <button onClick={signOut} aria-label="Sign out"
                    className="rounded p-2 text-gray-300 hover:bg-white/10 hover:text-white transition-colors">
                    <FaSignOutAlt />
                  </button>
                </>
              ) : (
                <button onClick={() => openModal('signin')}
                  className="bg-[#c9a84c] hover:bg-[#b8963e] text-[#1a2e4a] px-5 py-1.5 rounded text-sm font-bold transition-colors">
                  Login
                </button>
              )}
            </div>

            <button className="md:hidden text-white p-1" onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <FaTimes size={20}/> : <FaBars size={20}/>}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-[#1a2e4a] border-t border-[#243d60] px-4 pb-4">
            <div className="flex flex-col gap-3 pt-3">
              {['home','about','services','contact'].map(id => (
                <button key={id} onClick={() => scrollTo(id)}
                  className="text-gray-300 hover:text-[#c9a84c] text-sm font-medium capitalize text-left transition-colors">
                  {id}
                </button>
              ))}
              <div className="flex gap-3 mt-2">
                {isAuthenticated && user ? (
                  <>
                    <button onClick={() => { setMenuOpen(false); navigate(getRoleHomePath(user.role)); }}
                      className="flex-1 rounded bg-[#c9a84c] px-3 py-2 text-sm font-bold text-[#1a2e4a]">
                      {user.name} · {user.role}
                    </button>
                    <button onClick={signOut} aria-label="Sign out"
                      className="rounded border border-gray-500 px-3 py-2 text-gray-200">
                      <FaSignOutAlt />
                    </button>
                  </>
                ) : (
                  <button onClick={() => openModal('signin')} className="bg-[#c9a84c] hover:bg-[#b8963e] text-[#1a2e4a] text-sm flex-1 py-2 rounded font-bold transition-colors">Login</button>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* ── MODAL ── */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 px-4 py-6 overflow-y-auto"
          onClick={e => { if (e.target === e.currentTarget) setModalOpen(false); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md my-auto">

            {/* Modal header */}
            <div className="bg-[#1a2e4a] rounded-t-2xl px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="bg-[#c9a84c] p-1.5 rounded">
                  <FaTruck className="text-[#1a2e4a] text-sm"/>
                </div>
                <div>
                  <p className="text-white font-extrabold text-sm tracking-widest">TRIPORTAL</p>
                  <p className="text-[#c9a84c] text-xs">Naujan MBPLD Portal</p>
                </div>
              </div>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-white transition-colors p-1">
                <FaTimes size={16}/>
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-200">
              <button
                onClick={() => setTab('signin')}
                className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition-all border-b-2 ${
                  tab === 'signin'
                    ? 'border-[#c9a84c] text-[#1a2e4a]'
                    : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
              >
                <FaUser size={13}/> Sign In
              </button>
              <button
                onClick={() => { setModalOpen(false); navigate('/register'); }}
                className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition-all border-b-2 ${
                  tab === 'signup'
                    ? 'border-[#c9a84c] text-[#1a2e4a]'
                    : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
              >
                <FaUserPlus size={13}/> Sign Up
              </button>
            </div>

            {/* ── SIGN IN ── */}
            {tab === 'signin' && (
              <div className="px-6 py-6 space-y-4">
                {siError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2.5 flex items-start gap-2">
                    <span className="flex-shrink-0 mt-0.5">⚠</span><span>{siError}</span>
                  </div>
                )}

                <form onSubmit={handleSignIn} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Email</label>
                    <div className="relative">
                      <FaEnvelope className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12}/>
                      <input type="email" value={siEmail} onChange={e => setSiEmail(e.target.value)}
                        className="input-field pl-9 text-sm py-2.5" placeholder="you@example.com" autoComplete="email"/>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Password</label>
                    <div className="relative">
                      <FaLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12}/>
                      <input type={siShowPass ? 'text' : 'password'} value={siPass}
                        onChange={e => setSiPass(e.target.value)}
                        className="input-field pl-9 pr-10 text-sm py-2.5" placeholder="••••••••" autoComplete="current-password"/>
                      <button type="button" onClick={() => setSiShowPass(!siShowPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                        {siShowPass ? <FaEyeSlash size={13}/> : <FaEye size={13}/>}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" className="accent-[#1a2e4a]"/>
                      <span className="text-xs text-gray-500">Remember me</span>
                    </label>
                    <a href="#" className="text-xs text-[#1a2e4a] hover:text-[#c9a84c] font-medium transition-colors">Forgot password?</a>
                  </div>

                  <button type="submit" disabled={siLoading}
                    className="w-full bg-[#1a2e4a] hover:bg-[#243d60] disabled:bg-gray-400 text-white py-2.5 rounded-lg font-semibold text-sm uppercase tracking-wider transition-colors flex items-center justify-center gap-2">
                    {siLoading
                      ? <><span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/> Signing in…</>
                      : 'Sign In'
                    }
                  </button>
                </form>

                <p className="text-center text-xs text-gray-500">
                  No account?{' '}
                  <button onClick={() => { setModalOpen(false); navigate('/register'); }}
                    className="text-[#1a2e4a] font-semibold hover:text-[#c9a84c] transition-colors">
                    Sign up here
                  </button>
                </p>
              </div>
            )}

            {/* ── SIGN UP ── */}
            {tab === 'signup' && (
              <div className="px-6 py-6 space-y-4 max-h-[70vh] overflow-y-auto">

                {/* Success screen */}
                {suSuccess ? (
                  <div className="text-center py-4">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-4">
                      <span className="text-3xl">✅</span>
                    </div>
                    <h3 className="font-bold text-[#1a2e4a] text-lg mb-2">Application Submitted!</h3>
                    <div className="bg-[#f4f6f9] rounded-lg p-3 mb-3">
                      <p className="text-xs text-gray-500">Reference No.</p>
                      <p className="text-xl font-extrabold text-[#1a2e4a] font-mono">{suSuccess}</p>
                    </div>
                    <p className="text-gray-500 text-sm mb-1">Present this number at the BPLD office.</p>
                    <p className="text-gray-400 text-xs mb-5">Processing takes 1–3 business days.</p>
                    <button onClick={() => { setSuSuccess(''); setTab('signin'); }}
                      className="btn-primary text-sm px-6 py-2.5 justify-center w-full">
                      Go to Sign In
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Google sign-up */}
                    <button
                      type="button"
                      className="w-full flex items-center justify-center gap-3 border border-gray-300 hover:border-gray-400 hover:bg-gray-50 rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 transition-all shadow-sm"
                    >
                      <GoogleIcon /> Sign up with Google
                    </button>

                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-px bg-gray-200"/>
                      <span className="text-xs text-gray-400 font-medium">or fill in the form</span>
                      <div className="flex-1 h-px bg-gray-200"/>
                    </div>

                    <form onSubmit={handleSignUp} className="space-y-3">
                      {/* Role selector */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">I am a…</label>
                        <div className="grid grid-cols-2 gap-2">
                          {(['operator','driver'] as const).map(r => (
                            <button key={r} type="button" onClick={() => setSuRole(r)}
                              className={`py-2.5 px-3 rounded-lg border-2 text-xs font-semibold capitalize transition-all ${
                                suRole === r
                                  ? 'bg-[#1a2e4a] text-white border-[#1a2e4a]'
                                  : 'bg-white text-gray-600 border-gray-200 hover:border-[#1a2e4a]'
                              }`}>
                              {r === 'operator' ? '🛺 Operator' : '👤 Driver'}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Name */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">First Name</label>
                          <input className={`input-field text-sm py-2 ${suErrors.suFirst?'border-red-400':''}`}
                            value={suFirst} onChange={e=>setSuFirst(e.target.value)} placeholder="Juan"/>
                          {suErrors.suFirst && <p className="text-red-500 text-xs mt-0.5">{suErrors.suFirst}</p>}
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Last Name</label>
                          <input className={`input-field text-sm py-2 ${suErrors.suLast?'border-red-400':''}`}
                            value={suLast} onChange={e=>setSuLast(e.target.value)} placeholder="Dela Cruz"/>
                          {suErrors.suLast && <p className="text-red-500 text-xs mt-0.5">{suErrors.suLast}</p>}
                        </div>
                      </div>

                      {/* Email */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Email</label>
                        <input type="email" className={`input-field text-sm py-2 ${suErrors.suEmail?'border-red-400':''}`}
                          value={suEmail} onChange={e=>setSuEmail(e.target.value)} placeholder="juan@example.com"/>
                        {suErrors.suEmail && <p className="text-red-500 text-xs mt-0.5">{suErrors.suEmail}</p>}
                      </div>

                      {/* Phone + Barangay */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Phone</label>
                          <input className={`input-field text-sm py-2 ${suErrors.suPhone?'border-red-400':''}`}
                            value={suPhone} onChange={e=>setSuPhone(e.target.value)} placeholder="09XXXXXXXXX"/>
                          {suErrors.suPhone && <p className="text-red-500 text-xs mt-0.5">{suErrors.suPhone}</p>}
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Barangay</label>
                          <select className={`input-field text-sm py-2 bg-white ${suErrors.suAddress?'border-red-400':''}`}
                            value={suAddress} onChange={e=>setSuAddress(e.target.value)}>
                            <option value="">— Select —</option>
                            {BARANGAYS.map(b=><option key={b} value={b}>{b}</option>)}
                          </select>
                          {suErrors.suAddress && <p className="text-red-500 text-xs mt-0.5">{suErrors.suAddress}</p>}
                        </div>
                      </div>

                      {/* Plate / License */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                          {suRole === 'operator' ? 'Plate Number' : "Driver's License No."}
                        </label>
                        <input className={`input-field text-sm py-2 ${suErrors.suRef?'border-red-400':''}`}
                          value={suRef} onChange={e=>setSuRef(e.target.value)}
                          placeholder={suRole === 'operator' ? 'TRY-XXXX' : 'N01-XX-XXXXXX'}/>
                        {suErrors.suRef && <p className="text-red-500 text-xs mt-0.5">{suErrors.suRef}</p>}
                      </div>

                      {/* Password */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Password</label>
                        <div className="relative">
                          <input type={suShowPass ? 'text' : 'password'}
                            className={`input-field text-sm py-2 pr-10 ${suErrors.suPass?'border-red-400':''}`}
                            value={suPass} onChange={e=>setSuPass(e.target.value)} placeholder="Min. 8 characters"/>
                          <button type="button" onClick={()=>setSuShowPass(!suShowPass)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            {suShowPass ? <FaEyeSlash size={13}/> : <FaEye size={13}/>}
                          </button>
                        </div>
                        {suErrors.suPass && <p className="text-red-500 text-xs mt-0.5">{suErrors.suPass}</p>}
                      </div>

                      {/* Confirm password */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Confirm Password</label>
                        <input type="password"
                          className={`input-field text-sm py-2 ${suErrors.suConf?'border-red-400':''}`}
                          value={suConf} onChange={e=>setSuConf(e.target.value)} placeholder="Re-enter password"/>
                        {suErrors.suConf && <p className="text-red-500 text-xs mt-0.5">{suErrors.suConf}</p>}
                      </div>

                      <button type="submit" disabled={suLoading}
                        className="w-full bg-[#1a2e4a] hover:bg-[#243d60] disabled:bg-gray-400 text-white py-2.5 rounded-lg font-semibold text-sm uppercase tracking-wider transition-colors flex items-center justify-center gap-2 mt-1">
                        {suLoading
                          ? <><span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/> Submitting…</>
                          : <><FaUserPlus size={12}/> Submit Application</>
                        }
                      </button>
                    </form>

                    <p className="text-center text-xs text-gray-500">
                      Already have an account?{' '}
                      <button onClick={() => setTab('signin')}
                        className="text-[#1a2e4a] font-semibold hover:text-[#c9a84c] transition-colors">
                        Sign in
                      </button>
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
