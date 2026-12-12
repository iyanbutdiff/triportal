import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaUsers, FaFileAlt, FaCheckCircle, FaMoneyBillWave,
  FaExclamationTriangle, FaArrowUp, FaArrowDown,
  FaPlus, FaCommentAlt, FaClock, FaIdCard,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import {
  apiGetStats, apiGetPermits, apiGetPayments,
  apiRefreshStatuses,
  type SummaryStats, type Permit, type Payment,
} from '../../api/client';

const statusStyle: Record<string, string> = {
  active:        'bg-green-100 text-green-700',
  expiring_soon: 'bg-amber-100 text-amber-700',
  expired:       'bg-red-100 text-red-600',
  pending:       'bg-gray-100 text-gray-500',
};
const methodStyle: Record<string, string> = {
  gcash: 'bg-blue-100 text-blue-700',
  maya:  'bg-green-100 text-green-700',
  cash:  'bg-gray-100 text-gray-600',
  bank:  'bg-indigo-100 text-indigo-700',
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats,    setStats]    = useState<SummaryStats | null>(null);
  const [permits,  setPermits]  = useState<Permit[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        await apiRefreshStatuses();
        const [s, p, py] = await Promise.all([
          apiGetStats(), apiGetPermits(), apiGetPayments(),
        ]);
        setStats(s);
        setPermits(p);
        setPayments(py);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load data');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <span className="inline-block w-8 h-8 border-4 border-[#1a2e4a] border-t-transparent rounded-full animate-spin"/>
    </div>
  );

  if (error) return (
    <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm">
      ⚠ {error} — Make sure the API server is running (<code>npm run server</code>).
    </div>
  );

  const expiring     = permits.filter(p => p.status === 'expiring_soon');
  const expired      = permits.filter(p => p.status === 'expired');
  const recentPerms  = [...permits].slice(0, 7);
  const recentPays   = [...payments].slice(0, 4);

  const statCards = [
    { label: 'Total Operators', value: stats?.totalOperators ?? 0,  icon: <FaUsers size={20}/>,        color: 'bg-blue-50 text-blue-600',     trend: '', up: true },
    { label: 'Total Drivers',   value: stats?.totalDrivers ?? 0,    icon: <FaIdCard size={20}/>,       color: 'bg-indigo-50 text-indigo-600', trend: '', up: true },
    { label: 'Active Permits',  value: stats?.activePermits ?? 0,   icon: <FaCheckCircle size={20}/>,  color: 'bg-green-50 text-green-600',   trend: '', up: true },
    { label: 'Total Revenue',   value: `₱${(stats?.totalRevenue ?? 0).toLocaleString()}`,
      icon: <FaMoneyBillWave size={20}/>, color: 'bg-emerald-50 text-emerald-600', trend: '', up: true },
  ];

  return (
    <div className="space-y-5">
      {/* Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-xl border border-gray-100 shadow-sm px-6 py-4">
        <div>
          <h1 className="text-xl font-bold text-[#1a2e4a]">Good day, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {new Date().toLocaleDateString('en-PH', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}
            &nbsp;·&nbsp;Naujan MBPLD Admin Portal
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => navigate('/admin/operators')}
            className="inline-flex items-center gap-1.5 bg-[#1a2e4a] hover:bg-[#243d60] text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors">
            <FaPlus size={10}/> New Operator
          </button>
          <button onClick={() => navigate('/admin/sms')}
            className="inline-flex items-center gap-1.5 bg-[#c9a84c] hover:bg-[#b8963e] text-[#1a2e4a] px-4 py-2 rounded-lg text-xs font-semibold transition-colors">
            <FaCommentAlt size={10}/> Send SMS
          </button>
        </div>
      </div>

      {/* Alert */}
      {(expiring.length > 0 || expired.length > 0) && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl px-5 py-3.5 flex items-start gap-3">
          <FaExclamationTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={16}/>
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-800">Permit Attention Required</p>
            <p className="text-xs text-amber-700 mt-0.5">
              {expiring.length > 0 && <span><strong>{expiring.length}</strong> permit(s) expiring within 30 days. </span>}
              {expired.length  > 0 && <span><strong>{expired.length}</strong>  permit(s) have expired. </span>}
              <button onClick={() => navigate('/admin/sms')} className="underline font-semibold hover:text-amber-900">
                Send reminders →
              </button>
            </p>
          </div>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-start justify-between mb-3">
              <div className={`p-2.5 rounded-lg ${s.color}`}>{s.icon}</div>
              {s.trend && (
                <span className={`text-xs font-bold flex items-center gap-0.5 ${s.up ? 'text-emerald-600' : 'text-red-500'}`}>
                  {s.up ? <FaArrowUp size={9}/> : <FaArrowDown size={9}/>}{s.trend}
                </span>
              )}
            </div>
            <p className="text-2xl font-extrabold text-[#1a2e4a]">{s.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Status overview + expiring table */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#1a2e4a] flex items-center gap-2">
            <FaClock className="text-[#c9a84c]"/> Permit Status Overview
          </h2>
          {[
            { label: 'Active',        count: stats?.activePermits  ?? 0, bar: 'bg-green-500',  text: 'text-green-700' },
            { label: 'Expiring Soon', count: stats?.expiringSoon   ?? 0, bar: 'bg-amber-400',  text: 'text-amber-700' },
            { label: 'Expired',       count: stats?.expired        ?? 0, bar: 'bg-red-500',    text: 'text-red-600'  },
            { label: 'Pending Pay',   count: stats?.pendingPayments?? 0, bar: 'bg-gray-400',   text: 'text-gray-500' },
          ].map(s => {
            const total = stats?.totalPermits || 1;
            const pct   = Math.round((s.count / total) * 100);
            return (
              <div key={s.label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className={`font-semibold ${s.text}`}>{s.label}</span>
                  <span className="text-gray-600 font-bold">{s.count}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className={`h-2 rounded-full ${s.bar}`} style={{ width: `${pct}%` }}/>
                </div>
              </div>
            );
          })}
          <button onClick={() => navigate('/admin/permits')} className="text-xs text-[#c9a84c] font-semibold hover:underline">
            View all permits →
          </button>
        </div>

        <div className="xl:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-bold text-[#1a2e4a] flex items-center gap-2">
              <FaExclamationTriangle className="text-amber-500"/> Permits Expiring Soon
            </h2>
            <button onClick={() => navigate('/admin/sms')}
              className="text-xs bg-amber-100 text-amber-700 hover:bg-amber-200 px-3 py-1 rounded-full font-semibold transition-colors">
              Send All Reminders
            </button>
          </div>
          {expiring.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              <FaCheckCircle className="mx-auto mb-2 text-green-400" size={24}/>
              No permits expiring within 30 days.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#f4f6f9]">
                  <tr>
                    {['Permit No.','Operator','Expiry','Contact','Action'].map(h => (
                      <th key={h} className="text-left text-gray-500 font-semibold px-5 py-2.5 uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {expiring.map(p => (
                    <tr key={p.id} className="bg-amber-50/40 hover:bg-amber-50 transition-colors">
                      <td className="px-5 py-3 font-mono font-semibold text-[#1a2e4a]">{p.permit_no}</td>
                      <td className="px-5 py-3 font-medium text-[#1a2e4a]">{p.operator_name ?? '—'}</td>
                      <td className="px-5 py-3 text-amber-700 font-semibold whitespace-nowrap">
                        {new Date(p.expiry_date).toLocaleDateString('en-PH', { month:'short', day:'numeric', year:'numeric' })}
                      </td>
                      <td className="px-5 py-3 text-gray-500">{p.operator_phone ?? '—'}</td>
                      <td className="px-5 py-3">
                        <button onClick={() => navigate('/admin/sms')}
                          className="inline-flex items-center gap-1 bg-[#1a2e4a] hover:bg-[#243d60] text-white px-2.5 py-1 rounded text-xs font-semibold transition-colors">
                          <FaCommentAlt size={9}/> SMS
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent permits + payments */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-bold text-[#1a2e4a] flex items-center gap-2">
              <FaFileAlt className="text-[#c9a84c]"/> Recent Permits
            </h2>
            <button onClick={() => navigate('/admin/permits')} className="text-xs text-[#c9a84c] font-semibold hover:underline">View all →</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#f4f6f9]">
                <tr>
                  {['Permit No.','Operator','Type','Issued','Expiry','Status'].map(h => (
                    <th key={h} className="text-left text-gray-500 font-semibold px-4 py-2.5 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {recentPerms.map(p => (
                  <tr key={p.id} className="hover:bg-[#f9fafb] transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-[#1a2e4a]">{p.permit_no}</td>
                    <td className="px-4 py-3 text-gray-700 font-medium whitespace-nowrap">{p.operator_name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold capitalize ${p.type === 'new' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                        {p.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(p.issued_date).toLocaleDateString('en-PH', { month:'short', day:'numeric', year:'2-digit' })}
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(p.expiry_date).toLocaleDateString('en-PH', { month:'short', day:'numeric', year:'2-digit' })}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusStyle[p.status]}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70"/>
                        {p.status.replace('_',' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-bold text-[#1a2e4a] flex items-center gap-2">
              <FaMoneyBillWave className="text-[#c9a84c]" size={13}/> Recent Payments
            </h2>
            <button onClick={() => navigate('/admin/payments')} className="text-xs text-[#c9a84c] font-semibold hover:underline">View all →</button>
          </div>
          <div className="flex-1 divide-y divide-gray-50">
            {recentPays.map(pay => (
              <div key={pay.id} className="px-5 py-3.5 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono text-gray-500">{pay.reference_no}</span>
                  <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${methodStyle[pay.method]}`}>
                    {pay.method.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#1a2e4a]">{pay.operator_name ?? '—'}</p>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-sm font-extrabold text-[#1a2e4a]">₱{pay.amount.toLocaleString()}</span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    pay.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                    pay.status === 'pending'   ? 'bg-amber-100 text-amber-700' :
                    'bg-red-100 text-red-600'
                  }`}>{pay.status}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="px-5 py-3 border-t border-gray-100 bg-[#f4f6f9]">
            <button onClick={() => navigate('/admin/payments')}
              className="w-full text-center text-xs font-semibold text-[#1a2e4a] hover:text-[#c9a84c] transition-colors flex items-center justify-center gap-1">
              <FaPlus size={9}/> Record Payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
