import { useState, FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaTruck, FaEye, FaEyeSlash, FaCheckCircle, FaUserPlus } from 'react-icons/fa';

interface FormData {
  role: 'operator' | 'driver';
  firstName: string; lastName: string; middleName: string;
  address: string; phone: string; email: string; birthDate: string;
  referenceNo: string; // plate no for operator, license no for driver
  operatorEmail: string; licenseExpiry: string;
  routing: string; bodyNo: string; make: string; model: string; year: string;
  password: string; confirmPassword: string; agree: boolean;
}

const BARANGAYS = [
  'Poblacion','Bancuro','Buhangin','Nag-Iba','Tagumpay',
  'Mabini','Masagana','Matingain','Bucayao','Concepcion',
  'Dao','Estrella','Inaclagan','Ipo','Leuteboro',
];

interface FieldProps {
  label: string;
  id: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  children?: ReactNode;
}

const Field = ({ label, id, type = 'text', value, onChange, error, placeholder, children }: FieldProps) => (
  <div>
    <label htmlFor={id} className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">{label}</label>
    <div className="relative">
      <input id={id} type={type} value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={`input-field ${error ? 'border-red-400 ring-1 ring-red-300' : ''}`} />
      {children}
    </div>
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </div>
);

const Register = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState<FormData>({
    role: 'operator', firstName: '', lastName: '', middleName: '',
    address: '', phone: '', email: '', birthDate: '',
    referenceNo: '', operatorEmail: '', licenseExpiry: '',
    routing: '', bodyNo: '', make: '', model: '', year: String(new Date().getFullYear()),
    password: '', confirmPassword: '', agree: false,
  });
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const [showPass, setShowPass] = useState(false);
  const [showConf, setShowConf] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [refNumber, setRefNumber] = useState('');

  const set = (k: keyof FormData, v: string | boolean): void =>
    setForm(prev => ({ ...prev, [k]: v }));

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim())   e.firstName   = 'Required';
    if (!form.lastName.trim())    e.lastName    = 'Required';
    if (!form.address)            e.address     = 'Select your barangay';
    if (!form.phone.trim())       e.phone       = 'Required';
    if (!form.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.email = 'Invalid email';
    if (!form.birthDate)          e.birthDate   = 'Required';
    if (!form.referenceNo.trim()) e.referenceNo = form.role === 'operator' ? 'Plate number required' : 'License number required';
    if (!form.routing.trim()) e.routing = 'Permit routing is required';
    if (form.role === 'driver' && !form.operatorEmail.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.operatorEmail = 'Enter your linked operator’s registered email';
    if (form.role === 'driver' && !form.licenseExpiry) e.licenseExpiry = 'License expiry date is required';
    if (form.password.length < 8) e.password    = 'Min 8 characters';
    if (form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match';
    if (!form.agree)              e.agree       = 'You must accept the terms';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: form.role,
          firstName: form.firstName,
          lastName: form.lastName,
          middleName: form.middleName,
          address: `Brgy. ${form.address}, Naujan`,
          phone: form.phone,
          email: form.email,
          birthDate: form.birthDate,
          referenceNo: form.referenceNo,
          operatorEmail: form.operatorEmail,
          licenseExpiry: form.licenseExpiry,
          routing: form.routing,
          bodyNo: form.bodyNo,
          make: form.make,
          model: form.model,
          year: form.year,
          password: form.password,
        }),
      });
      const body = await res.json().catch(() => ({})) as { error?: string; permit_id?: number };
      if (!res.ok) throw new Error(body.error || 'Registration failed');
      setRefNumber(`APP-${body.permit_id ?? Math.floor(10000 + Math.random() * 90000)}`);
      setSubmitted(true);
    } catch (error) {
      setErrors({ _: error instanceof Error ? error.message : 'Registration failed' });
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex flex-col">
        <div className="bg-[#1a2e4a] border-b border-[#c9a84c] py-3 px-6 flex items-center gap-2">
          <div className="bg-[#c9a84c] p-1 rounded"><FaTruck className="text-[#1a2e4a] text-sm" /></div>
          <span className="text-white font-extrabold text-base tracking-widest">TRIPORTAL</span>
        </div>
        <div className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 p-10 max-w-md w-full text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-100 mb-5">
              <FaCheckCircle className="text-green-500 text-4xl" />
            </div>
            <h2 className="text-[#1a2e4a] font-bold text-2xl mb-2">Application Submitted!</h2>
            <div className="bg-[#f4f6f9] rounded-lg p-3 mb-4">
              <p className="text-xs text-gray-500">Reference Number</p>
              <p className="text-xl font-extrabold text-[#1a2e4a] font-mono">{refNumber}</p>
            </div>
            <p className="text-gray-500 text-sm leading-relaxed mb-2">
              Your application has been submitted to the BPLD office.
              Please <strong>present this reference number</strong> when you visit.
            </p>
            <p className="text-gray-400 text-xs mb-7">Processing takes 1–3 business days. You will receive an SMS upon approval.</p>
            <div className="space-y-3">
              <button onClick={() => navigate('/login')} className="btn-primary w-full justify-center text-sm uppercase">Back to Login</button>
              <button onClick={() => navigate('/')} className="btn-outline w-full justify-center text-sm uppercase">Return to Homepage</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col">
      <div className="bg-[#1a2e4a] border-b border-[#c9a84c] py-3 px-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="bg-[#c9a84c] p-1 rounded"><FaTruck className="text-[#1a2e4a] text-sm" /></div>
          <span className="text-white font-extrabold text-base tracking-widest">TRIPORTAL</span>
        </Link>
        <span className="text-gray-400 text-xs uppercase tracking-widest hidden sm:block">Permit Application</span>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg">
          <div className="bg-[#1a2e4a] rounded-t-xl px-8 py-6 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#c9a84c]/20 border-2 border-[#c9a84c]/40 mb-3">
              <FaUserPlus className="text-[#c9a84c] text-lg" />
            </div>
            <h1 className="text-white font-bold text-xl">Permit Application</h1>
            <p className="text-gray-400 text-sm mt-1">Naujan MBPLD — Tricycle Permit System</p>
          </div>

          <div className="bg-white rounded-b-xl shadow-xl px-8 py-8 border border-gray-200 border-t-0">
            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Role selector */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">I am applying as a…</label>
                <div className="grid grid-cols-2 gap-3">
                  {(['operator','driver'] as const).map(r => (
                    <button key={r} type="button" onClick={() => set('role', r)}
                      className={`py-3 px-4 rounded-lg border-2 text-sm font-semibold capitalize transition-all ${
                        form.role === r
                          ? 'bg-[#1a2e4a] text-white border-[#1a2e4a]'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-[#1a2e4a]'
                      }`}>
                      {r === 'operator' ? '🛺 Tricycle Operator' : '👤 Tricycle Driver'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Name row */}
              <div className="grid grid-cols-2 gap-4">
                <Field label="First Name" id="firstName" value={form.firstName}
                  onChange={v => set('firstName', v)} error={errors.firstName} placeholder="Juan" />
                <Field label="Last Name" id="lastName" value={form.lastName}
                  onChange={v => set('lastName', v)} error={errors.lastName} placeholder="Dela Cruz" />
              </div>
              <Field label="Middle Name" id="middleName" value={form.middleName}
                onChange={v => set('middleName', v)} placeholder="Santos (optional)" />

              {/* Address */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Barangay Address</label>
                <select value={form.address} onChange={e => set('address', e.target.value)}
                  className={`input-field bg-white ${errors.address ? 'border-red-400' : ''}`}>
                  <option value="">— Select Barangay —</option>
                  {BARANGAYS.map(b => <option key={b} value={b}>Brgy. {b}, Naujan</option>)}
                </select>
                {errors.address && <p className="text-red-500 text-xs mt-1">{errors.address}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Contact Number" id="phone" value={form.phone}
                  onChange={v => set('phone', v)} error={errors.phone} placeholder="09XXXXXXXXX" />
                <Field label="Birthdate" id="birthDate" type="date" value={form.birthDate}
                  onChange={v => set('birthDate', v)} error={errors.birthDate} />
              </div>

              <Field label="Email Address" id="email" type="email" value={form.email}
                onChange={v => set('email', v)} error={errors.email} placeholder="juan@example.com" />

              <Field
                label={form.role === 'operator' ? 'Plate Number' : 'Driver\'s License No.'}
                id="referenceNo" value={form.referenceNo}
                onChange={v => set('referenceNo', v)} error={errors.referenceNo}
                placeholder={form.role === 'operator' ? 'TRY-XXXX' : 'N01-XX-XXXXXX'} />

              <Field label="Permit Routing / Route Area" id="routing" value={form.routing}
                onChange={v => set('routing', v)} error={errors.routing}
                placeholder="e.g. Poblacion - Bancuro route" />

              {form.role === 'operator' && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Body Number" id="bodyNo" value={form.bodyNo}
                      onChange={v => set('bodyNo', v)} placeholder="Optional" />
                    <Field label="Tricycle Year" id="year" type="number" value={form.year}
                      onChange={v => set('year', v)} placeholder={String(new Date().getFullYear())} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Make" id="make" value={form.make}
                      onChange={v => set('make', v)} placeholder="Optional" />
                    <Field label="Model" id="model" value={form.model}
                      onChange={v => set('model', v)} placeholder="Optional" />
                  </div>
                </>
              )}

              {form.role === 'driver' && (
                <>
                  <Field label="Linked Operator Email" id="operatorEmail" type="email" value={form.operatorEmail}
                    onChange={v => set('operatorEmail', v)} error={errors.operatorEmail}
                    placeholder="operator@example.com" />
                  <Field label="Driver License Expiry" id="licenseExpiry" type="date" value={form.licenseExpiry}
                    onChange={v => set('licenseExpiry', v)} error={errors.licenseExpiry} />
                </>
              )}

              <Field label="Password" id="password" type={showPass ? 'text' : 'password'}
                value={form.password} onChange={v => set('password', v)}
                error={errors.password} placeholder="Min. 8 characters">
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPass ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                </button>
              </Field>

              <Field label="Confirm Password" id="confirmPassword" type={showConf ? 'text' : 'password'}
                value={form.confirmPassword} onChange={v => set('confirmPassword', v)}
                error={errors.confirmPassword} placeholder="Re-enter password">
                <button type="button" onClick={() => setShowConf(!showConf)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showConf ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                </button>
              </Field>

              <div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.agree} onChange={e => set('agree', e.target.checked)}
                    className="mt-0.5 accent-[#1a2e4a]" />
                  <span className="text-xs text-gray-600">
                    I certify that all information provided is true and accurate. I agree to the{' '}
                    <a href="#" className="text-[#1a2e4a] font-semibold hover:underline">Terms of Use</a>{' '}and{' '}
                    <a href="#" className="text-[#1a2e4a] font-semibold hover:underline">Privacy Policy</a>{' '}
                    of the Naujan MBPLD Portal.
                  </span>
                </label>
                {errors.agree && <p className="text-red-500 text-xs mt-1">{errors.agree}</p>}
              </div>

              <button type="submit" disabled={loading}
                className="w-full bg-[#1a2e4a] hover:bg-[#243d60] disabled:bg-gray-400 text-white py-3 rounded-lg font-semibold text-sm uppercase tracking-wider transition-colors flex items-center justify-center gap-2">
                {loading
                  ? <><span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Submitting…</>
                  : 'Submit Application'
                }
              </button>
            </form>

            <p className="text-center text-xs text-gray-500 mt-6">
              Already have an account?{' '}
              <Link to="/login" className="text-[#1a2e4a] font-semibold hover:text-[#c9a84c] transition-colors">Login here</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
