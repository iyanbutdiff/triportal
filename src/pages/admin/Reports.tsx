import { useEffect, useState } from 'react';
import { FaDownload, FaFileCsv, FaFilePdf, FaChartBar, FaArrowUp, FaSync, FaCalendarAlt } from 'react-icons/fa';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  apiGetStats, apiGetMonthlyPermits, apiGetRevenueByMethod, apiGetPermits,
  apiGetBarangayData, apiGetTopOperators,
  type SummaryStats, type MonthlyData, type MethodRevenue,
  type BarangayBreakdown, type TopOperator, type Permit,
} from '../../api/client';

type DateRange = 'last6'|'last12'|'ytd';

const Reports = () => {
  const [stats,      setStats]      = useState<SummaryStats|null>(null);
  const [monthly,    setMonthly]    = useState<MonthlyData[]>([]);
  const [methods,    setMethods]    = useState<MethodRevenue[]>([]);
  const [barangay,   setBarangay]   = useState<BarangayBreakdown[]>([]);
  const [topOps,     setTopOps]     = useState<TopOperator[]>([]);
  const [permits,    setPermits]    = useState<Permit[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');
  const [dateRange,  setDateRange]  = useState<DateRange>('last6');

  const load = async () => {
    setLoading(true);
    try {
      const [s, m, me, b, t, p] = await Promise.all([
        apiGetStats(), apiGetMonthlyPermits(), apiGetRevenueByMethod(),
        apiGetBarangayData(), apiGetTopOperators(), apiGetPermits(),
      ]);
      setStats(s); setMonthly(m); setMethods(me); setBarangay(b); setTopOps(t); setPermits(p);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const exportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Revenue', stats?.totalRevenue ?? 0],
      ['Active Permits', stats?.activePermits ?? 0],
      ['Expiring Soon', stats?.expiringSoon ?? 0],
      ['Expired', stats?.expired ?? 0],
      [],
      ['Permit No.', 'Operator', 'Routing', 'Status', 'Fee'],
      ...permits.map(p => [p.permit_no, p.operator_name ?? '', p.routing, p.status, Number(p.fee)]),
    ];
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'BPLD Summary');
    XLSX.writeFile(workbook, `triportal-report-${new Date().toISOString().slice(0,10)}.csv`);
  };

  const exportXlsx = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Revenue', stats?.totalRevenue ?? 0],
      ['Active Permits', stats?.activePermits ?? 0],
      ['Expiring Soon', stats?.expiringSoon ?? 0],
      ['Expired', stats?.expired ?? 0],
      [],
      ['Permit No.', 'Operator', 'Routing', 'Status', 'Fee'],
      ...permits.map(p => [p.permit_no, p.operator_name ?? '', p.routing, p.status, Number(p.fee)]),
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), 'BPLD Summary');
    XLSX.writeFile(workbook, `triportal-report-${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('TRIPORTAL - BPLD Permit Report', 14, 16);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString('en-PH')}`, 14, 23);
    autoTable(doc, {
      startY: 30,
      head: [['Metric', 'Value']],
      body: [
        ['Total Revenue', `PHP ${(stats?.totalRevenue ?? 0).toLocaleString()}`],
        ['Active Permits', String(stats?.activePermits ?? 0)],
        ['Expiring Soon', String(stats?.expiringSoon ?? 0)],
        ['Expired', String(stats?.expired ?? 0)],
        [],
        ['Permit No.', 'Operator', 'Routing', 'Status', 'Fee'],
        ...permits.map(p => [p.permit_no, p.operator_name ?? '', p.routing, p.status, `PHP ${Number(p.fee).toLocaleString()}`]),
      ],
    });
    doc.save(`triportal-report-${new Date().toISOString().slice(0,10)}.pdf`);
  };

  const maxCount   = Math.max(...monthly.map(m => m.count ?? 0), 1);
  const maxMethod  = Math.max(...methods.map(m => Number(m.total)), 1);
  const totalRev   = methods.reduce((s, m) => s + Number(m.total), 0);
  const collectionEff = stats ? Math.round(((stats.activePermits + stats.expiringSoon) / (stats.totalPermits || 1)) * 100) : 0;

  const methodStyle: Record<string,string> = { gcash:'bg-blue-500', maya:'bg-green-500', cash:'bg-gray-400', bank:'bg-indigo-500' };

  const archiveReports = [
    { name:'Q4 2025 Permit Summary Report',       date:'2026-01-10', type:'Quarterly', size:'1.8 MB' },
    { name:'December 2025 Collection Report',     date:'2026-01-05', type:'Monthly',   size:'920 KB' },
    { name:'FY 2025 Annual BPLD Report',           date:'2026-01-02', type:'Annual',    size:'4.2 MB' },
    { name:'November 2025 Permit Issuance Report', date:'2025-12-05', type:'Monthly',   size:'780 KB' },
    { name:'SMS Notifications Audit Log Q4 2025',  date:'2025-12-31', type:'Audit',     size:'340 KB' },
  ];

  if (loading) return <div className="flex items-center justify-center h-64"><span className="inline-block w-8 h-8 border-4 border-[#1a2e4a] border-t-transparent rounded-full animate-spin"/></div>;
  if (error)   return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm">⚠ {error}</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1a2e4a]">Reports & Analytics</h1>
          <p className="text-gray-500 text-sm mt-0.5">Live data from the MySQL database.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 border border-gray-200 bg-white rounded-lg px-3 py-1.5">
            <FaCalendarAlt className="text-gray-400" size={12}/>
            <select className="text-xs font-medium text-gray-700 bg-transparent outline-none cursor-pointer"
              value={dateRange} onChange={e=>setDateRange(e.target.value as DateRange)}>
              <option value="last6">Last 6 months</option>
              <option value="last12">Last 12 months</option>
              <option value="ytd">Year to date</option>
            </select>
          </div>
          <button onClick={load} className="inline-flex items-center gap-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            <FaSync size={10}/> Refresh
          </button>
          <button onClick={()=>window.print()} className="inline-flex items-center gap-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            🖨 Print
          </button>
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            <FaFileCsv size={12}/> CSV
          </button>
          <button onClick={exportXlsx} className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            <FaDownload size={12}/> XLSX
          </button>
          <button onClick={exportPdf} className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            <FaFilePdf size={12}/> PDF
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label:'Total Revenue (YTD)', value:`₱${(stats?.totalRevenue??0).toLocaleString()}`, cls:'bg-emerald-50 text-emerald-600' },
          { label:'Active Permits',      value:stats?.activePermits??0,                          cls:'bg-green-50 text-green-600' },
          { label:'Expiring / Expired',  value:`${stats?.expiringSoon??0} / ${stats?.expired??0}`,cls:'bg-amber-50 text-amber-600' },
          { label:'Collection Efficiency',value:`${collectionEff}%`,                              cls:'bg-blue-50 text-blue-600' },
        ].map(c=>(
          <div key={c.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-start justify-between mb-2">
              <div className={`p-2 rounded-lg ${c.cls}`}><FaChartBar size={16}/></div>
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-0.5"><FaArrowUp size={9}/>Live</span>
            </div>
            <p className="text-2xl font-extrabold text-[#1a2e4a] mt-2">{c.value}</p>
            <p className="text-xs font-semibold text-gray-600 mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Bar chart */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-bold text-[#1a2e4a] text-sm flex items-center gap-2">
                <FaChartBar className="text-[#c9a84c]"/> Monthly Permit Issuances
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">From database — last 6 months</p>
            </div>
          </div>
          {monthly.length === 0 ? (
            <div className="h-32 flex items-center justify-center text-gray-400 text-sm">No data yet.</div>
          ) : (
            <div className="flex items-end gap-4 h-44">
              {monthly.map((m,i)=>{
                const h      = Math.round(((m.count??0) / maxCount)*100);
                const isLast = i===monthly.length-1;
                return (
                  <div key={`${m.year}-${m.month_num}`} className="flex-1 flex flex-col items-center gap-1.5">
                    <span className="text-xs font-bold text-[#1a2e4a]">{m.count}</span>
                    <div className="w-full flex items-end" style={{height:'120px'}}>
                      <div className={`w-full rounded-t-md ${isLast?'bg-[#c9a84c]':'bg-[#1a2e4a]'} hover:opacity-80 transition-opacity`}
                        style={{height:`${h}%`}}
                        title={`${m.month} ${m.year}: ${m.count} permits`}
                      />
                    </div>
                    <span className="text-xs text-gray-500 font-medium">{m.month}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Revenue by method */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-bold text-[#1a2e4a] text-sm mb-4">Revenue by Payment Method</h2>
          <div className="space-y-4">
            {methods.map(m=>{
              const pct = Math.round((Number(m.total)/maxMethod)*100);
              return (
                <div key={m.method}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-semibold text-gray-700 uppercase">{m.method}</span>
                    <span className="font-bold text-[#1a2e4a]">₱{Number(m.total).toLocaleString()}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2.5">
                    <div className={`h-2.5 rounded-full ${methodStyle[m.method]??'bg-gray-400'}`} style={{width:`${pct}%`}}/>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 pt-4 border-t border-gray-100">
            <p className="text-xs text-gray-500">Total paid / verified revenue</p>
            <p className="text-xl font-extrabold text-[#1a2e4a]">₱{totalRev.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Collection efficiency */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <h2 className="font-bold text-[#1a2e4a] text-sm mb-3">Collection Efficiency</h2>
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-gray-600">Paid permits vs total issued</span>
              <span className="font-bold text-[#1a2e4a]">{collectionEff}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-3">
              <div className="h-3 rounded-full bg-[#1a2e4a]" style={{width:`${collectionEff}%`}}/>
            </div>
          </div>
          <span className="text-2xl font-extrabold text-[#1a2e4a] flex-shrink-0">{collectionEff}%</span>
        </div>
      </div>

      {/* Top 5 operators */}
      {topOps.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-bold text-[#1a2e4a] text-sm mb-4">Top 5 Operators by Revenue</h2>
          <div className="space-y-3">
            {topOps.map((o,i)=>{
              const max = Number(topOps[0].total)||1;
              const pct = Math.round((Number(o.total)/max)*100);
              return (
                <div key={o.name} className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#1a2e4a] text-white text-xs font-bold flex items-center justify-center flex-shrink-0">{i+1}</span>
                  <div className="flex-1">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-[#1a2e4a]">{o.name}</span>
                      <span className="font-bold text-[#1a2e4a]">₱{Number(o.total).toLocaleString()}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div className="h-2 rounded-full bg-[#c9a84c]" style={{width:`${pct}%`}}/>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Barangay breakdown */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-bold text-[#1a2e4a] text-sm">Permit Breakdown by Barangay</h2>
          <p className="text-xs text-gray-400 mt-0.5">Live from database.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f6f9] border-b border-gray-100">
              <tr>
                {['Barangay','Operators','Active Permits','Expired','Revenue'].map(h=>(
                  <th key={h} className="text-left text-gray-500 font-semibold px-5 py-3 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {barangay.length===0 ? (
                <tr><td colSpan={5} className="text-center py-8 text-gray-400">No data.</td></tr>
              ) : barangay.map(r=>(
                <tr key={r.barangay} className="hover:bg-[#f9fafb] transition-colors">
                  <td className="px-5 py-3 font-semibold text-[#1a2e4a]">Brgy. {r.barangay}</td>
                  <td className="px-5 py-3 text-gray-600 font-medium">{r.operators}</td>
                  <td className="px-5 py-3"><span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-semibold">{r.active_permits}</span></td>
                  <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${r.expired_permits>0?'bg-red-100 text-red-600':'bg-gray-100 text-gray-500'}`}>{r.expired_permits}</span></td>
                  <td className="px-5 py-3 font-bold text-[#1a2e4a]">₱{Number(r.revenue).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Archive */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-bold text-[#1a2e4a] text-sm">Report Archive</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f6f9] border-b border-gray-100">
              <tr>
                {['Report Name','Type','Generated On','Size','Status','Action'].map(h=>(
                  <th key={h} className="text-left text-gray-500 font-semibold px-5 py-3 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {archiveReports.map((r,i)=>(
                <tr key={i} className="hover:bg-[#f9fafb] transition-colors">
                  <td className="px-5 py-3 font-semibold text-[#1a2e4a]">{r.name}</td>
                  <td className="px-5 py-3"><span className="bg-[#1a2e4a]/10 text-[#1a2e4a] px-2 py-0.5 rounded font-semibold">{r.type}</span></td>
                  <td className="px-5 py-3 text-gray-500 whitespace-nowrap">{new Date(r.date).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})}</td>
                  <td className="px-5 py-3 text-gray-500">{r.size}</td>
                  <td className="px-5 py-3"><span className="inline-flex items-center gap-1 bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-semibold"><span className="w-1.5 h-1.5 bg-green-500 rounded-full"/> Ready</span></td>
                  <td className="px-5 py-3"><button className="inline-flex items-center gap-1.5 text-[#1a2e4a] hover:text-[#c9a84c] font-semibold transition-colors"><FaDownload size={11}/> Download</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Reports;
