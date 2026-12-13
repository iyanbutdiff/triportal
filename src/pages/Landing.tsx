import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { getServicePath, type ServiceKey } from '../utils/serviceLinks';
import heroBg from '../assets/images/naujan-tricycles-hero.jpg';
import {
  FaTruck, FaSync, FaCreditCard, FaCommentAlt, FaCheckCircle,
  FaPhoneAlt, FaEnvelope, FaMapMarkerAlt, FaArrowRight,
  FaShieldAlt, FaFileAlt, FaMobileAlt, FaChartLine,
} from 'react-icons/fa';

const Landing = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const scrollTo = (id: string): void => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const openService = (service: ServiceKey): void => {
    if (!isAuthenticated || !user) {
      navigate('/login', { state: { service } });
      return;
    }
    navigate(getServicePath(user.role, service));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* ── HERO ── */}
      <section id="home" className="relative min-h-screen flex items-center bg-[#1a2e4a] overflow-hidden pt-16">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${heroBg})`, opacity: 0.45 }} />
        <div className="absolute inset-0 bg-[#1a2e4a]/60" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-28 text-left">
          <span className="inline-flex items-center gap-2 bg-[#c9a84c]/20 border border-[#c9a84c]/40 text-[#c9a84c] text-xs font-bold px-4 py-1.5 rounded-full mb-6 uppercase tracking-widest">
            Official Government Portal · LGU Naujan
          </span>
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold text-white leading-none mb-3 tracking-tight">
            TRIPORTAL
          </h1>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#c9a84c] mb-3">
            Naujan Municipal Tricycle Permit Management System
          </h2>
          <p className="text-gray-300 text-base sm:text-lg max-w-xl mb-10 leading-relaxed">
            Business Permit and License Division · Municipality of Naujan, Oriental Mindoro<br />
            Apply, renew, and track tricycle permits online — fast, secure, and paperless.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 mb-14">
            <button onClick={() => navigate('/register')}
              className="bg-[#c9a84c] hover:bg-[#b8963e] text-[#1a2e4a] px-8 py-3.5 rounded-lg font-bold text-sm uppercase tracking-wider transition-colors shadow-lg inline-flex items-center gap-2">
              <FaFileAlt size={14} /> Apply for Permit
            </button>
            <button onClick={() => scrollTo('about')}
              className="border-2 border-white/40 hover:border-white text-white px-8 py-3.5 rounded-lg font-semibold text-sm uppercase tracking-wider transition-all">
              Learn More
            </button>
          </div>
          <div className="flex flex-wrap gap-5 text-xs text-gray-400 uppercase tracking-widest">
            {['LGU Naujan Accredited','DICT Ready','Secure Portal','Mobile-Ready'].map(b => (
              <span key={b} className="flex items-center gap-1.5">
                <FaCheckCircle className="text-[#c9a84c]" />{b}
              </span>
            ))}
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0,40 C360,80 1080,0 1440,40 L1440,60 L0,60 Z" fill="#f4f6f9" />
          </svg>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="bg-[#f4f6f9] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { value: '450+',   label: 'Registered Operators',  sub: 'Active in the system' },
              { value: '380+',   label: 'Active Permits',         sub: 'Currently valid' },
              { value: '620+',   label: 'Permits Processed',      sub: 'This fiscal year' },
              { value: '1,200+', label: 'SMS Reminders Sent',     sub: 'Renewal notifications' },
            ].map(s => (
              <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-6 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className="text-3xl font-extrabold text-[#c9a84c] mb-1">{s.value}</div>
                <div className="text-[#1a2e4a] font-semibold text-sm mb-0.5">{s.label}</div>
                <div className="text-gray-400 text-xs">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SERVICES ── */}
      <section id="services" className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="text-[#c9a84c] font-bold text-xs uppercase tracking-widest">What We Offer</span>
            <h2 className="text-3xl font-bold text-[#1a2e4a] mt-2">Portal Services</h2>
            <div className="w-16 h-1 bg-[#c9a84c] mx-auto mt-4 rounded-full" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
            {[
              { icon: <FaTruck size={28}/>,      title: 'Permit Application',   desc: 'Register as a tricycle operator or driver and submit your permit application online without visiting the office.', service: 'application' as const },
              { icon: <FaSync size={28}/>,       title: 'Permit Renewal',       desc: 'Renew your expiring tricycle permit easily. Receive automated reminders before your permit expires.', service: 'renewal' as const },
              { icon: <FaCreditCard size={28}/>, title: 'Online Payment',       desc: 'Pay permit fees via GCash, Maya, or bank transfer. All transactions are recorded and receipts issued.', service: 'payment' as const },
              { icon: <FaCommentAlt size={28}/>, title: 'SMS Notifications',    desc: 'Receive SMS reminders for permit expiry, renewal confirmations, and payment acknowledgements.', service: 'sms' as const },
            ].map(s => (
              <button key={s.title} type="button" onClick={() => openService(s.service)}
                className="group bg-[#f4f6f9] hover:bg-[#1a2e4a] rounded-xl p-7 border border-gray-100 transition-all duration-300 text-left cursor-pointer">
                <div className="text-[#c9a84c] mb-4 group-hover:scale-110 transition-transform duration-300 inline-block">{s.icon}</div>
                <h3 className="font-bold text-[#1a2e4a] group-hover:text-white text-base mb-2 transition-colors">{s.title}</h3>
                <p className="text-gray-500 group-hover:text-gray-300 text-sm leading-relaxed transition-colors">{s.desc}</p>
                <span className="inline-flex items-center gap-1.5 mt-4 text-xs font-bold text-[#1a2e4a] group-hover:text-[#c9a84c] transition-colors">
                  Open service <FaArrowRight size={10} />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── PERMIT STATUS INFO ── */}
      <section className="bg-[#f4f6f9] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="text-[#c9a84c] font-bold text-xs uppercase tracking-widest">Permit Status Guide</span>
            <h2 className="text-3xl font-bold text-[#1a2e4a] mt-2">Understanding Your Permit Status</h2>
            <div className="w-16 h-1 bg-[#c9a84c] mx-auto mt-4 rounded-full" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { color: 'border-green-400 bg-green-50', badge: 'bg-green-100 text-green-700', dot: 'bg-green-500', label: 'Active', title: 'Permit is Valid', desc: 'Your tricycle permit is current and valid. Continue operations as normal. Keep a copy of your permit inside your vehicle at all times.' },
              { color: 'border-amber-400 bg-amber-50', badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500', label: 'Expiring Soon', title: 'Renewal Required', desc: 'Your permit expires within 30 days. Visit the BPLD office or use this portal to submit your renewal before the expiry date to avoid penalties.' },
              { color: 'border-red-400 bg-red-50',     badge: 'bg-red-100 text-red-700',     dot: 'bg-red-500',   label: 'Expired',       title: 'Permit has Expired', desc: 'Your permit is no longer valid. Continued operation without a valid permit is a violation. Renew immediately. A penalty fee may apply.' },
            ].map(s => (
              <div key={s.label} className={`rounded-xl border-l-4 border border-gray-200 p-6 ${s.color}`}>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-3 ${s.badge}`}>
                  <span className={`w-2 h-2 rounded-full ${s.dot}`} />{s.label}
                </span>
                <h3 className="font-bold text-[#1a2e4a] text-base mb-2">{s.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="text-[#c9a84c] font-bold text-xs uppercase tracking-widest">Process Guide</span>
            <h2 className="text-3xl font-bold text-[#1a2e4a] mt-2">How It Works</h2>
            <div className="w-16 h-1 bg-[#c9a84c] mx-auto mt-4 rounded-full" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { step: '01', icon: <FaShieldAlt size={28}/>, title: 'Register Account', desc: 'Create your account as a Tricycle Operator or Driver. Provide personal and vehicle information.' },
              { step: '02', icon: <FaFileAlt size={28}/>,   title: 'Submit Application', desc: 'Fill out the permit application form online. The BPLD staff will review and process your application.' },
              { step: '03', icon: <FaCreditCard size={28}/>,title: 'Pay Permit Fees',   desc: 'Pay the required permit fees via GCash, Maya, cash at the counter, or bank transfer.' },
              { step: '04', icon: <FaTruck size={28}/>,     title: 'Receive Permit',    desc: 'Claim your permit at the BPLD office. Receive an SMS confirmation with your permit details.' },
            ].map(s => (
              <div key={s.step} className="text-center">
                <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#1a2e4a] mb-5">
                  <span className="text-[#c9a84c]">{s.icon}</span>
                  <span className="absolute -top-1 -right-1 w-7 h-7 bg-[#c9a84c] rounded-full flex items-center justify-center text-[#1a2e4a] text-xs font-extrabold">{s.step}</span>
                </div>
                <h3 className="font-bold text-[#1a2e4a] text-base mb-2">{s.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ABOUT ── */}
      <section id="about" className="bg-[#f4f6f9] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <div>
              <span className="text-[#c9a84c] font-bold text-xs uppercase tracking-widest">About the Division</span>
              <h2 className="text-3xl font-bold text-[#1a2e4a] mt-2 mb-5">Naujan BPLD</h2>
              <div className="w-16 h-1 bg-[#c9a84c] rounded-full mb-6" />
              <p className="text-gray-600 leading-relaxed mb-5">
                The Business Permit and License Division (BPLD) of the Municipality of Naujan, Oriental Mindoro
                is the official government office responsible for the regulation and licensing of tricycles
                operating within the municipality.
              </p>
              <p className="text-gray-600 leading-relaxed mb-8">
                TRIPORTAL is the official digital platform developed to modernize and streamline the tricycle
                permit application, renewal, and monitoring process — in line with the DICT's eGov initiative
                for local government units.
              </p>
              <button onClick={() => navigate('/register')}
                className="inline-flex items-center gap-2 bg-[#1a2e4a] hover:bg-[#243d60] text-white px-6 py-3 rounded-lg font-semibold text-sm transition-colors">
                Apply for Permit <FaArrowRight size={12} />
              </button>
            </div>
            <div className="space-y-3">
              {[
                { icon: <FaUsers />, title: 'Operator & Driver Registry',  desc: 'Centralized database of all registered tricycle operators and drivers.' },
                { icon: <FaFileAlt />, title: 'Permit Status Monitoring',  desc: 'Real-time tracking of active, expiring, and expired permits.' },
                { icon: <FaCreditCard />, title: 'Online Payment Support', desc: 'GCash, Maya, and bank transfer payment options.' },
                { icon: <FaCommentAlt />, title: 'SMS Reminders',          desc: 'Automated renewal reminders via API-based SMS service.' },
                { icon: <FaMobileAlt />, title: 'Mobile Access',           desc: 'Fully responsive portal accessible on any device.' },
                { icon: <FaChartLine />, title: 'Report Generation',       desc: 'Administrative reports for audit and compliance purposes.' },
              ].map(f => (
                <div key={f.title} className="flex gap-3 bg-white rounded-lg p-4 border border-gray-100 shadow-sm">
                  <div className="text-[#c9a84c] mt-0.5 flex-shrink-0 text-lg">{f.icon}</div>
                  <div>
                    <p className="font-semibold text-[#1a2e4a] text-sm">{f.title}</p>
                    <p className="text-gray-500 text-xs mt-0.5">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── CONTACT ── */}
      <section id="contact" className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="text-[#c9a84c] font-bold text-xs uppercase tracking-widest">Get in Touch</span>
            <h2 className="text-3xl font-bold text-[#1a2e4a] mt-2">Contact Us</h2>
            <div className="w-16 h-1 bg-[#c9a84c] mx-auto mt-4 rounded-full" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="space-y-5">
              {[
                { icon: <FaMapMarkerAlt size={18}/>, label: 'Office Address', value: 'Municipal Hall, Poblacion, Naujan, Oriental Mindoro 5204' },
                { icon: <FaPhoneAlt size={18}/>,     label: 'Phone',          value: '(043) 288-0001 | (043) 288-0002' },
                { icon: <FaEnvelope size={18}/>,     label: 'Email',          value: 'mbpld@naujan.gov.ph' },
              ].map(c => (
                <div key={c.label} className="flex gap-4 bg-[#f4f6f9] rounded-xl p-5 border border-gray-200">
                  <div className="bg-[#1a2e4a] text-[#c9a84c] p-3 rounded-lg flex-shrink-0 self-start">{c.icon}</div>
                  <div>
                    <p className="font-semibold text-[#1a2e4a] text-sm mb-0.5">{c.label}</p>
                    <p className="text-gray-500 text-sm">{c.value}</p>
                  </div>
                </div>
              ))}
              <div className="bg-[#1a2e4a] rounded-xl p-5 text-white">
                <p className="font-semibold text-sm mb-1">Office Hours</p>
                <p className="text-gray-300 text-sm">Monday – Friday: 8:00 AM – 5:00 PM</p>
                <p className="text-gray-300 text-sm">Saturday – Sunday: Closed</p>
                <p className="text-[#c9a84c] text-xs mt-2">Portal support available 24/7.</p>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
              <h3 className="font-bold text-[#1a2e4a] text-lg mb-6">Send a Message</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">First Name</label>
                    <input className="input-field" placeholder="Juan" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Last Name</label>
                    <input className="input-field" placeholder="Dela Cruz" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Email Address</label>
                  <input className="input-field" type="email" placeholder="juan@example.com" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Subject</label>
                  <input className="input-field" placeholder="e.g. Inquiry about tricycle permit" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Message</label>
                  <textarea className="input-field resize-none" rows={4} placeholder="Write your message here…" />
                </div>
                <button className="btn-primary w-full justify-center text-sm uppercase tracking-wider">Submit Inquiry</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

// Needed for the about section icons used inline
function FaUsers(props: { className?: string }) { return <svg className={props.className} style={{display:'inline'}} viewBox="0 0 640 512" width="1em" height="1em" fill="currentColor"><path d="M96 224c35.3 0 64-28.7 64-64s-28.7-64-64-64-64 28.7-64 64 28.7 64 64 64zm448 0c35.3 0 64-28.7 64-64s-28.7-64-64-64-64 28.7-64 64 28.7 64 64 64zm32 32h-64c-17.6 0-33.5 7.1-45.1 18.6C495.5 302.8 528 338.5 528 384h80c17.7 0 32-14.3 32-32v-32c0-35.3-28.7-64-64-64zm-256 0c61.9 0 112-50.1 112-112S381.9 32 320 32 208 82.1 208 144s50.1 112 112 112zm76.8 32h-8.3c-20.8 10-43.9 16-68.5 16s-47.6-6-68.5-16h-8.3C179.6 288 128 339.6 128 403.2V432c0 26.5 21.5 48 48 48h288c26.5 0 48-21.5 48-48v-28.8c0-63.6-51.6-115.2-115.2-115.2zm-223.7 18.6C161.5 295.1 145.6 288 128 288H64c-35.3 0-64 28.7-64 64v32c0 17.7 14.3 32 32 32h80c0-45.5 32.5-81.2 60.3-109.4z"/></svg>; }

export default Landing;
