import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaTruck, FaEye, FaEyeSlash, FaInfoCircle, FaLock, FaEnvelope } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    if (!email || !password) { setError('Please enter your email and password.'); return; }
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.success) navigate('/admin/dashboard');
    else setError(result.message);
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col">
      {/* Top bar */}
      <div className="bg-[#1a2e4a] border-b border-[#c9a84c] py-3 px-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="bg-[#c9a84c] p-1 rounded"><FaTruck className="text-[#1a2e4a] text-sm" /></div>
          <div>
            <span className="text-white font-extrabold text-base tracking-widest">TRIPORTAL</span>
            <p className="text-[#c9a84c] text-xs">Naujan MBPLD</p>
          </div>
        </Link>
        <span className="text-gray-400 text-xs uppercase tracking-widest hidden sm:block">Official Tricycle Permit System</span>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Card header */}
          <div className="bg-[#1a2e4a] rounded-t-xl px-8 py-7 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#c9a84c]/20 border-2 border-[#c9a84c]/40 mb-4">
              <FaLock className="text-[#c9a84c] text-xl" />
            </div>
            <h1 className="text-white font-bold text-xl">Secure Login</h1>
            <p className="text-gray-400 text-sm mt-1">BPLD Administrator Access</p>
          </div>

          {/* Card body */}
          <div className="bg-white rounded-b-xl shadow-xl px-8 py-8 border border-gray-200 border-t-0">
            {/* Demo credentials */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-5 flex gap-2">
              <FaInfoCircle className="text-blue-500 flex-shrink-0 mt-0.5" size={13} />
              <div className="text-xs text-blue-700">
                <p className="font-semibold mb-0.5">Demo Admin Credentials</p>
                <p>Email: <span className="font-mono">admin@admin.com</span></p>
                <p>Password: <span className="font-mono">adminpermit</span></p>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-5 flex items-start gap-2">
                <span className="mt-0.5 flex-shrink-0">⚠</span><span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Email Address</label>
                <div className="relative">
                  <FaEnvelope className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                    className="input-field pl-9" placeholder="admin@admin.com" autoComplete="email" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Password</label>
                <div className="relative">
                  <FaLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                  <input type={showPass ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="input-field pl-9 pr-10" placeholder="••••••••" autoComplete="current-password" />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                    {showPass ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="accent-[#1a2e4a]" />
                  <span className="text-gray-600 text-xs">Remember me</span>
                </label>
                <a href="#" className="text-xs text-[#1a2e4a] hover:text-[#c9a84c] font-medium transition-colors">Forgot password?</a>
              </div>
              <button type="submit" disabled={loading}
                className="w-full bg-[#1a2e4a] hover:bg-[#243d60] disabled:bg-gray-400 text-white py-3 rounded-lg font-semibold text-sm uppercase tracking-wider transition-colors flex items-center justify-center gap-2 mt-2">
                {loading
                  ? <><span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Authenticating…</>
                  : 'Login to Portal'
                }
              </button>
            </form>

            <p className="text-center text-xs text-gray-500 mt-6">
              Need to apply for a permit?{' '}
              <Link to="/register" className="text-[#1a2e4a] font-semibold hover:text-[#c9a84c] transition-colors">Register here</Link>
            </p>
          </div>
          <p className="text-center text-xs text-gray-400 mt-5">
            © 2026 Triportal — Naujan MBPLD. For authorized personnel only.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
