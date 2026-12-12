import { Link } from 'react-router-dom';
import { FaTruck, FaPhone, FaEnvelope, FaMapMarkerAlt, FaFacebook, FaTwitter } from 'react-icons/fa';

const Footer = () => {
  const scrollTo = (id: string): void => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#0f1e30] text-gray-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">

          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="bg-[#c9a84c] p-1.5 rounded">
                <FaTruck className="text-[#1a2e4a] text-base" />
              </div>
              <div>
                <span className="text-white font-extrabold text-lg tracking-widest">TRIPORTAL</span>
                <p className="text-[#c9a84c] text-xs">Naujan Municipal BPLD</p>
              </div>
            </div>
            <p className="text-sm text-gray-400 leading-relaxed max-w-xs">
              Official tricycle permit management system of the Municipality of Naujan,
              Business Permit and License Division, Oriental Mindoro, Philippines.
            </p>
            <div className="flex gap-3 mt-5">
              {[FaFacebook, FaTwitter].map((Icon, i) => (
                <a key={i} href="#"
                  className="bg-[#1a2e4a] hover:bg-[#c9a84c] hover:text-[#1a2e4a] text-gray-300 p-2 rounded transition-all">
                  <Icon size={15} />
                </a>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h4 className="text-white font-semibold text-xs uppercase tracking-widest mb-4">Quick Links</h4>
            <ul className="space-y-2.5">
              {['home','about','services','contact'].map(id => (
                <li key={id}>
                  <button onClick={() => scrollTo(id)}
                    className="text-gray-400 hover:text-[#c9a84c] text-sm capitalize transition-colors">
                    {id}
                  </button>
                </li>
              ))}
              <li><Link to="/login" className="text-gray-400 hover:text-[#c9a84c] text-sm transition-colors">Admin Login</Link></li>
              <li><Link to="/register" className="text-gray-400 hover:text-[#c9a84c] text-sm transition-colors">Apply for Permit</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-semibold text-xs uppercase tracking-widest mb-4">Contact</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-2 text-sm text-gray-400">
                <FaMapMarkerAlt className="text-[#c9a84c] mt-0.5 flex-shrink-0" />
                <span>Municipal Hall, Poblacion, Naujan, Oriental Mindoro 5204</span>
              </li>
              <li className="flex items-center gap-2 text-sm text-gray-400">
                <FaPhone className="text-[#c9a84c] flex-shrink-0" />
                <span>(043) 288-0001</span>
              </li>
              <li className="flex items-center gap-2 text-sm text-gray-400">
                <FaEnvelope className="text-[#c9a84c] flex-shrink-0" />
                <span>mbpld@naujan.gov.ph</span>
              </li>
            </ul>
            <div className="bg-[#1a2e4a] rounded-lg p-3 mt-4">
              <p className="text-xs font-semibold text-white mb-0.5">Office Hours</p>
              <p className="text-xs text-gray-400">Mon–Fri: 8:00 AM – 5:00 PM</p>
              <p className="text-xs text-[#c9a84c] mt-1">Online portal: 24/7</p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#1a2e4a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <p className="text-xs text-gray-500">© 2026 Triportal — Naujan MBPLD. All rights reserved.</p>
          <p className="text-xs text-gray-600">Republic of the Philippines · Oriental Mindoro</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
