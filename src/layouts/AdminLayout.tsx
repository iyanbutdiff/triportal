import { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  FaTruck, FaTachometerAlt, FaUsers, FaIdCard,
  FaFileAlt, FaMoneyBillWave, FaCommentAlt, FaChartBar,
  FaCog, FaBars, FaTimes, FaBell, FaSignOutAlt,
  FaCaretDown, FaUserCircle, FaKey, FaChevronRight,
  FaExclamationTriangle,
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import { apiGetNotifications, apiGetStats, apiMarkNotificationRead, type AdminNotification } from '../api/client';

const navItems = [
  { to: '/admin/dashboard', icon: <FaTachometerAlt size={13} />, label: 'Dashboard' },
  { to: '/admin/operators', icon: <FaUsers size={13} />,         label: 'Operators' },
  { to: '/admin/drivers',   icon: <FaIdCard size={13} />,        label: 'Drivers' },
  { to: '/admin/permits',   icon: <FaFileAlt size={13} />,       label: 'Permits' },
  { to: '/admin/payments',  icon: <FaMoneyBillWave size={13} />, label: 'Payments' },
  { to: '/admin/sms',       icon: <FaCommentAlt size={13} />,    label: 'SMS' },
  { to: '/admin/reports',   icon: <FaChartBar size={13} />,      label: 'Reports' },
  { to: '/admin/settings',  icon: <FaCog size={13} />,           label: 'Settings' },
];

const pageTitles: Record<string, string> = {
  '/admin/dashboard': 'Dashboard',
  '/admin/operators': 'Operator Management',
  '/admin/drivers':   'Driver Management',
  '/admin/permits':   'Permit Registry',
  '/admin/payments':  'Payment Records',
  '/admin/sms':       'SMS Notifications',
  '/admin/reports':   'Reports & Analytics',
  '/admin/settings':  'Settings',
};

const AdminLayout = () => {
  const [mobileOpen, setMobileOpen]     = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen]       = useState(false);
  const [expiring, setExpiring]         = useState(0);
  const [expired,  setExpired]          = useState(0);
  const [applicationNotifications, setApplicationNotifications] = useState<AdminNotification[]>([]);
  const { user, logout }                = useAuth();
  const navigate                        = useNavigate();
  const location                        = useLocation();
  const userMenuRef                     = useRef<HTMLDivElement>(null);
  const notifRef                        = useRef<HTMLDivElement>(null);

  const pageTitle = pageTitles[location.pathname] ?? 'Admin';

  useEffect(() => {
    apiGetStats()
      .then(s => { setExpiring(s.expiringSoon); setExpired(s.expired); })
      .catch(() => {});
    apiGetNotifications()
      .then(setApplicationNotifications)
      .catch(() => setApplicationNotifications([]));
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent): void => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
      if (notifRef.current   && !notifRef.current.contains(e.target as Node))    setNotifOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = (): void => { logout(); navigate('/'); };

  const notificationItems = [
    { id: undefined, text: `${expiring} permit(s) expiring within 30 days`, time: 'Now', urgent: true },
    { id: undefined, text: `${expired} permit(s) have expired — renewal required`, time: 'Now', urgent: true },
    { id: undefined, text: '1 payment pending confirmation', time: '1 hr ago', urgent: false },
    ...applicationNotifications.map(n => ({
      id: n.id,
      text: n.message,
      time: new Date(n.created_at).toLocaleString('en-PH'),
      urgent: n.read_at === null,
    })),
  ];

  const handleApplicationNotification = async (id?: number) => {
    if (id) {
      await apiMarkNotificationRead(id).catch(() => {});
      setApplicationNotifications(current => current.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n));
    }
    navigate('/admin/permits');
    setNotifOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9]">

      {/* ── TOP NAV ── */}
      <header className="bg-[#1a2e4a] border-b-2 border-[#c9a84c] sticky top-0 z-50 shadow-md no-print">
        <div className="max-w-screen-2xl mx-auto px-4">
          <div className="flex items-center justify-between h-14">

            {/* Logo + nav links */}
            <div className="flex items-center gap-5">
              <NavLink to="/admin/dashboard" className="flex items-center gap-2 flex-shrink-0">
                <div className="bg-[#c9a84c] p-1 rounded">
                  <FaTruck className="text-[#1a2e4a] text-sm" />
                </div>
                <div className="hidden sm:block">
                  <span className="text-white font-extrabold text-sm tracking-widest">TRIPORTAL</span>
                  <p className="text-[#c9a84c] text-xs leading-none">Naujan MBPLD</p>
                </div>
              </NavLink>

              <nav className="hidden lg:flex items-center gap-0.5">
                {navItems.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 px-3 py-2 rounded text-xs font-semibold transition-all whitespace-nowrap ${
                        isActive
                          ? 'bg-[#c9a84c] text-[#1a2e4a]'
                          : 'text-gray-300 hover:bg-[#243d60] hover:text-white'
                      }`
                    }
                  >
                    {item.icon}{item.label}
                  </NavLink>
                ))}
              </nav>
            </div>

            {/* Right: notifs + user */}
            <div className="flex items-center gap-2">

              {/* Notification bell */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => { setNotifOpen(o => !o); setUserMenuOpen(false); }}
                  className="relative p-2 text-gray-300 hover:text-white hover:bg-[#243d60] rounded transition-all"
                >
                  <FaBell size={15} />
                  {(expiring + expired + applicationNotifications.filter(n => n.read_at === null).length) > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-[#f4f6f9]">
                      <span className="font-bold text-[#1a2e4a] text-sm">Notifications</span>
                      <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full font-bold">
                        {notificationItems.length}
                      </span>
                    </div>
                    <div className="divide-y divide-gray-50 max-h-64 overflow-y-auto">
                      {notificationItems.map((n, i) => (
                        <div key={n.id ?? i} onClick={() => void handleApplicationNotification(n.id)}
                          className={`flex gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer ${n.urgent ? 'bg-red-50/40' : ''}`}>
                          <FaExclamationTriangle className={`mt-0.5 flex-shrink-0 ${n.urgent ? 'text-amber-500' : 'text-gray-400'}`} size={12} />
                          <div>
                            <p className="text-xs font-medium text-gray-800 leading-snug">{n.text}</p>
                            <p className="text-xs text-gray-400 mt-0.5">{n.time}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="px-4 py-2.5 border-t border-gray-100 text-center">
                      <button
                        onClick={() => { navigate('/admin/permits'); setNotifOpen(false); }}
                        className="text-xs text-[#1a2e4a] hover:text-[#c9a84c] font-semibold transition-colors"
                      >
                        View all permits →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* User menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => { setUserMenuOpen(o => !o); setNotifOpen(false); }}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-[#243d60] transition-all"
                >
                  <div className="w-7 h-7 rounded-full bg-[#c9a84c] flex items-center justify-center text-[#1a2e4a] font-bold text-xs flex-shrink-0">
                    {user?.name?.charAt(0) ?? 'A'}
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-white text-xs font-semibold leading-tight truncate max-w-[100px]">{user?.name}</p>
                    <p className="text-gray-400 text-xs leading-tight capitalize">Administrator</p>
                  </div>
                  <FaCaretDown className="text-gray-400" size={10} />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-gray-100 bg-[#f4f6f9]">
                      <p className="text-xs font-bold text-[#1a2e4a] truncate">{user?.name}</p>
                      <p className="text-xs text-gray-400 truncate">{user?.email}</p>
                    </div>
                    <div className="py-1">
                      <button
                        onClick={() => { navigate('/admin/settings'); setUserMenuOpen(false); }}
                        className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs text-gray-700 hover:bg-[#f4f6f9] transition-colors"
                      >
                        <FaUserCircle className="text-gray-400" /> My Profile
                      </button>
                      <button
                        onClick={() => { navigate('/admin/settings'); setUserMenuOpen(false); }}
                        className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs text-gray-700 hover:bg-[#f4f6f9] transition-colors"
                      >
                        <FaKey className="text-gray-400" /> Change Password
                      </button>
                    </div>
                    <div className="border-t border-gray-100 py-1">
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs text-red-600 hover:bg-red-50 transition-colors font-semibold"
                      >
                        <FaSignOutAlt /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile hamburger */}
              <button
                className="lg:hidden p-2 text-gray-300 hover:text-white hover:bg-[#243d60] rounded transition-all"
                onClick={() => setMobileOpen(o => !o)}
              >
                {mobileOpen ? <FaTimes size={15} /> : <FaBars size={15} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#243d60] bg-[#1a2e4a] px-4 pb-3 pt-2">
            {navItems.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold mb-1 transition-all ${
                    isActive ? 'bg-[#c9a84c] text-[#1a2e4a]' : 'text-gray-300 hover:bg-[#243d60] hover:text-white'
                  }`
                }
              >
                {item.icon}{item.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {/* Breadcrumb */}
      <div className="max-w-screen-2xl mx-auto w-full px-4 py-2 flex items-center gap-1.5 text-xs text-gray-500 no-print">
        <span>Admin</span>
        <FaChevronRight size={9} />
        <span className="text-[#1a2e4a] font-semibold">{pageTitle}</span>
      </div>

      {/* Page content */}
      <main className="max-w-screen-2xl mx-auto w-full px-4 pb-10 flex-1">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
