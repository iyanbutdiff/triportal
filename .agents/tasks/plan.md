# Implementation Plan — Triportal Admin Pages Enhancement

## Project context

- **Repo**: `c:\Users\moren\Desktop\Triportal`
- **Stack**: React 18 + Vite + TypeScript (`strict: true`) + TailwindCSS
- **Build**: `npx tsc --noEmit` then `npx vite build` (both run via `npm run build`)
- **Icons available**: `react-icons/fa` and `react-icons/fa6` and `react-icons/md`
- **No new npm packages**
- **TailwindCSS rule**: Only use arbitrary-value classes for brand colors: `bg-[#1a2e4a]`, `text-[#c9a84c]`, `bg-[#f4f6f9]`. All other styling uses standard Tailwind utility classes.
- **TypeScript rule**: All new state must be explicitly typed — no implicit `any`. With `strict: true` the compiler will reject `noImplicitAny` violations.

---

## Key data facts (read from mockData.ts)

- `mockPermits`: 12 entries. IDs 4, 5, 10 are `expiring_soon`; IDs 6, 7 are `expired`; rest are `active` or `pending`.
- `mockPayments`: 15 entries. ID 10 is `pending`; ID 14 is `failed`; rest are `confirmed`.
- `mockOperators`: 8 entries. All have `id`, `operatorNo`, `firstName`, `lastName`, `phone`, `email`, `address`, `status`.
- `mockSmsLogs`: 7 entries. `SmsLog` type has `id`, `recipient`, `phone`, `message`, `type`, `status`, `sentAt`.
- `feeSchedule` exported from mockData: `{ operatorPermit: 850, driverPermit: 450, penalty: 200, sticker: 50 }`.
- `mockDrivers`: 7 entries. Each has `licenseExpiry` (string ISO date), `operatorId`.
- Permit lookup for operators/drivers: `mockPermits.find(p => p.operatorId === op.id)` — first match wins.

---

## Implementation order (dependency-safe)

Files are edited in this order: Dashboard → Operators → Drivers → Permits → Payments → SMS → Reports → Settings.

---

- [ ] 1. **Dashboard.tsx** — Add Today's Task List, Permit Calendar strip, and "vs last month" stat deltas.

  **State variables to add** (none — computed inline from existing imports):
  - No new `useState` needed; all three features are computed from `mockPermits` and `mockPayments` which are already imported.

  **Feature 1 — Today's Task List widget**
  - Compute `expiringThisWeek`: permits where `expiryDate` is within the next 7 calendar days from today (compare `new Date(p.expiryDate)` to `today` and `weekEnd = new Date(today); weekEnd.setDate(today.getDate()+7)`).
  - Compute `pendingPaymentsCount`: `mockPayments.filter(p => p.status === 'pending').length`.
  - Compute `newRegistrations`: hardcode to 3 (no timestamp field on operators for filtering by "new").
  - Add a new white card section below the alert banner, titled "Today's Tasks" with a `FaTasks` icon (import from `react-icons/fa`). Render three checklist rows as `<button onClick={() => navigate('...')}>` items, each with a circle checkbox icon (use `FaRegCircle` from `react-icons/fa`), the task text, and a count badge.
  - Row 1: `${expiringThisWeek.length} permits expiring this week — send reminders` → navigates to `/admin/sms`.
  - Row 2: `${pendingPaymentsCount} pending payments to confirm` → navigates to `/admin/payments`.
  - Row 3: `${newRegistrations} new registrations awaiting approval` → navigates to `/admin/operators`.
  - Import `FaTasks` and `FaRegCircle` (both from `react-icons/fa`).

  **Feature 2 — Permit Calendar strip**
  - Build a 7-element array `calendarDays`: `Array.from({length:7}, (_,i) => { const d = new Date(today); d.setDate(today.getDate()+i); return d; })`.
  - For each day, check if any permit's `expiryDate` matches that day's ISO date string (`d.toISOString().split('T')[0]`).
  - Render a horizontal `flex` row of 7 day cells. Each cell shows: short weekday (Mon/Tue…) on top, the date number in the middle, and a gold dot (`bg-[#c9a84c]`) below if any permit expires that day.
  - Today's cell gets a `bg-[#1a2e4a] text-white` style; other cells get `bg-white` with a hover.
  - Place this strip in a new white card below the Task List widget.

  **Feature 3 — "vs last month" stat deltas**
  - In the existing `statCards` array definition, each item already has a `trend` field (e.g. `'+2'`). Add a `delta` string field to each entry: `'+2 from last month'`, `'+1 from last month'`, `'+5 from last month'`, `'+12% from last month'`.
  - Below the `<p className="text-xs text-gray-500 mt-0.5">{s.label}</p>` in each stat card, add `<p className="text-xs text-gray-400 mt-0.5">{s.delta}</p>`.
  - **TypeScript**: add `delta: string` to the inline object type inferred from `statCards`. Since it is an array literal, TypeScript infers the type — no explicit type annotation needed as long as every element has the field.

  **Files**: `src/pages/admin/Dashboard.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors. `npx vite build` — succeeds.

---

- [ ] 2. **Operators.tsx** — Add Permit status column, Send SMS modal, Bulk action bar, Filter by permit status.

  **New imports**:
  - `import { mockPermits, mockSmsLogs, Permit, SmsLog } from '../../data/mockData';` — add `mockPermits`, `mockSmsLogs`, `Permit`, `SmsLog` to the existing mockData import. `Operator` is already imported.
  - Add `FaCommentAlt, FaSms` from `react-icons/fa` to existing icon import.

  **New state variables** (all explicitly typed):
  ```ts
  const [smsLogs, setSmsLogs]             = useState<SmsLog[]>(mockSmsLogs);
  const [smsModalOp, setSmsModalOp]       = useState<Operator | null>(null);
  const [smsName, setSmsName]             = useState('');
  const [smsPhone, setSmsPhone]           = useState('');
  const [smsMsgType, setSmsMsgType]       = useState<SmsLog['type']>('expiry_reminder');
  const [smsMsg, setSmsMsg]               = useState('');
  const [smsBanner, setSmsBanner]         = useState('');
  const [selectedIds, setSelectedIds]     = useState<number[]>([]);
  const [permitFilter, setPermitFilter]   = useState('all');   // 'all'|'active'|'expiring_soon'|'expired'
  ```

  **Helper — permit status lookup**:
  ```ts
  const getPermitStatus = (operatorId: number): Permit['status'] | null => {
    const p = mockPermits.find(p => p.operatorId === operatorId);
    return p ? p.status : null;
  };
  ```

  **Feature 1 — Permit status column**
  - In the filtered/paginated loop, after the existing Status `<td>`, insert a new `<td>` that calls `getPermitStatus(o.id)`.
  - If `null`, render `<span className="text-gray-400 text-xs">—</span>`.
  - Otherwise render a badge: `active` → `bg-green-100 text-green-700`; `expiring_soon` → `bg-amber-100 text-amber-700`; `expired` → `bg-red-100 text-red-600`; `pending` → `bg-gray-100 text-gray-500`.
  - Add `'Permit'` to the `<thead>` column list after `'Status'`. Increase `colSpan` in the empty-row `<td>` to 8.

  **Feature 2 — Send SMS icon button**
  - In the row actions `<div>`, after the existing Ban/Activate button, add:
    ```tsx
    <button onClick={() => openSmsModal(o)} className="p-1.5 rounded hover:bg-indigo-50 text-indigo-400 hover:text-indigo-700 transition-colors" title="Send SMS">
      <FaCommentAlt size={13}/>
    </button>
    ```
  - `openSmsModal(op: Operator)`:
    ```ts
    const openSmsModal = (op: Operator) => {
      setSmsModalOp(op);
      setSmsName(`${op.firstName} ${op.lastName}`);
      setSmsPhone(op.phone);
      setSmsMsgType('expiry_reminder');
      setSmsMsg(`Your tricycle permit is expiring soon. Please visit the BPLD office to renew. - Naujan BPLD`);
    };
    ```
  - SMS modal JSX: fixed overlay, white card, header "Send SMS to [name]". Fields: Recipient Name (pre-filled, editable text input bound to `smsName`), Phone (pre-filled, editable, bound to `smsPhone`), Message Type select (3 options same as SmsLog type union), Message textarea (bound to `smsMsg`). Send and Cancel buttons.
  - On Send: append a new `SmsLog` to `smsLogs`, show `smsBanner` for 3s, close modal.
    ```ts
    const handleSendSms = () => {
      if (!smsModalOp) return;
      const newLog: SmsLog = {
        id: smsLogs.length + 1,
        recipient: smsName,
        phone: smsPhone,
        message: smsMsg,
        type: smsMsgType,
        status: 'sent',
        sentAt: new Date().toISOString(),
      };
      setSmsLogs(prev => [newLog, ...prev]);
      setSmsModalOp(null);
      setSmsBanner(`SMS sent to ${smsName}`);
      setTimeout(() => setSmsBanner(''), 3000);
    };
    ```

  **Feature 3 — Bulk action bar**
  - Add a checkbox as first column header (`<th>`): `<input type="checkbox" onChange={e => setSelectedIds(e.target.checked ? paginated.map(o => o.id) : [])} checked={selectedIds.length === paginated.length && paginated.length > 0}/>`.
  - In each row, first `<td>`: `<input type="checkbox" checked={selectedIds.includes(o.id)} onChange={e => setSelectedIds(prev => e.target.checked ? [...prev, o.id] : prev.filter(id => id !== o.id))}/>`.
  - Increase `colSpan` in empty row to 9.
  - Floating bar (render at bottom of the component, outside the table wrapper):
    ```tsx
    {selectedIds.length > 0 && (
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-[#1a2e4a] text-white px-6 py-3 rounded-full shadow-2xl">
        <span className="text-xs font-semibold">{selectedIds.length} selected</span>
        <button className="bg-[#c9a84c] text-[#1a2e4a] px-4 py-1.5 rounded-full text-xs font-bold hover:bg-[#b8963e]">
          Send SMS to {selectedIds.length}
        </button>
        <button className="border border-white/40 px-4 py-1.5 rounded-full text-xs font-bold hover:bg-white/10">
          Export {selectedIds.length}
        </button>
        <button onClick={() => setSelectedIds([])} className="ml-2 text-white/60 hover:text-white"><FaTimes size={12}/></button>
      </div>
    )}
    ```

  **Feature 4 — Permit filter dropdown**
  - In the toolbar, after the existing status filter `<select>`, add:
    ```tsx
    <select className="input-field text-sm py-2 w-40 bg-white" value={permitFilter} onChange={e => { setPermitFilter(e.target.value); setPage(1); }}>
      <option value="all">All Permits</option>
      <option value="active">Active</option>
      <option value="expiring_soon">Expiring Soon</option>
      <option value="expired">Expired</option>
    </select>
    ```
  - Update `filtered` to also apply this filter:
    ```ts
    const filtered = operators.filter(o => {
      const name = `...`.toLowerCase();
      const matchName = name.includes(search.toLowerCase());
      const matchStatus = statusF === 'all' || o.status === statusF;
      const ps = getPermitStatus(o.id);
      const matchPermit = permitFilter === 'all' || ps === permitFilter;
      return matchName && matchStatus && matchPermit;
    });
    ```
  - **TypeScript pitfall**: `getPermitStatus` returns `Permit['status'] | null`. When comparing `ps === permitFilter`, `permitFilter` is `string`. Use `ps !== null && ps === permitFilter` for the non-'all' branch, or cast `ps as string`.

  **Files**: `src/pages/admin/Operators.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors.

---

- [ ] 3. **Drivers.tsx** — Add license expiry row borders, Permit status column, Send SMS modal, Print Driver ID card modal.

  **New imports**:
  - Add `mockPermits, Permit, SmsLog, mockSmsLogs, mockOperators` to the existing mockData import. `mockOperators` is already used (`getOperatorName`), so only add missing ones.
  - Add `FaCommentAlt, FaPrint` to icon imports (already has `FaEdit`, etc.).
  - `FaClock` from `react-icons/fa` for the Print ID modal header.

  **New state variables**:
  ```ts
  const [smsLogs, setSmsLogs]           = useState<SmsLog[]>(mockSmsLogs);
  const [smsModalDriver, setSmsModalDriver] = useState<typeof mockDrivers[0] | null>(null);
  // ↑ use Driver type: import Driver from mockData — it is already imported
  const [smsName, setSmsName]           = useState('');
  const [smsPhone, setSmsPhone]         = useState('');
  const [smsMsgType, setSmsMsgType]     = useState<SmsLog['type']>('expiry_reminder');
  const [smsMsg, setSmsMsg]             = useState('');
  const [smsBanner, setSmsBanner]       = useState('');
  const [printIdDriver, setPrintIdDriver] = useState<Driver | null>(null);
  ```

  **Helper**:
  ```ts
  const getPermitForOperator = (operatorId: number) =>
    mockPermits.find(p => p.operatorId === operatorId) ?? null;
  ```
  Return type is `Permit | null` (TypeScript infers it from `?? null`).

  **Feature 1 — License expiry row borders**
  - The existing code already computes `expiring` (bool) and `expired` (bool) for each row. Update the `<tr>` className:
    ```tsx
    <tr key={d.id} className={`hover:bg-[#f9fafb] transition-colors ${
      expired  ? 'border-l-4 border-red-500' :
      expiring ? 'border-l-4 border-amber-400' : ''
    }`}>
    ```
  - **TypeScript pitfall**: `expiring` is already declared in the outer scope as `const expiring = licExpiring(d)` inside the `map` callback — the naming clashes with the outer `const expiring = licExpiring(...)` used for page counts. Rename the row-level variable to `rowExpiring` and `rowExpired` to avoid shadowing. Same for `expired`.

  **Feature 2 — Driver Permit status column**
  - Same badge pattern as Operators. Call `getPermitForOperator(d.operatorId)?.status ?? null`.
  - Insert `<td>` after the Status column. Add `'Permit'` to `<thead>`. Increase empty-row `colSpan` to 8.

  **Feature 3 — Send SMS quick action**
  - Identical modal pattern to Operators. `openSmsModal(d: Driver)` pre-fills name, phone, sets type to `expiry_reminder`.
  - Add `<FaCommentAlt size={13}/>` button in row actions after the Ban/Activate button.

  **Feature 4 — Print Driver ID card modal**
  - Add `<FaPrint size={13}/>` button in row actions (after SMS button):
    ```tsx
    <button onClick={() => setPrintIdDriver(d)} className="p-1.5 rounded hover:bg-purple-50 text-purple-400 hover:text-purple-700 transition-colors" title="Print ID">
      <FaPrint size={13}/>
    </button>
    ```
  - Modal (render after the existing Add/Edit modal):
    ```tsx
    {printIdDriver && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm">
          <div className="flex items-center justify-between bg-[#1a2e4a] rounded-t-xl px-6 py-4 no-print">
            <h3 className="text-white font-bold text-sm">Driver ID Card</h3>
            <button onClick={() => setPrintIdDriver(null)} className="text-gray-400 hover:text-white"><FaTimes size={15}/></button>
          </div>
          <div className="p-6">
            {/* Card */}
            <div className="border-2 border-[#1a2e4a] rounded-xl p-5 font-serif space-y-3">
              <div className="text-center border-b border-gray-200 pb-3">
                <p className="text-xs font-bold text-[#1a2e4a] uppercase tracking-widest">NAUJAN BPLD — Driver ID</p>
              </div>
              {/* Name + avatar */}
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-[#1a2e4a] flex items-center justify-center text-white text-xl font-bold flex-shrink-0">
                  {printIdDriver.firstName[0]}{printIdDriver.lastName[0]}
                </div>
                <div>
                  <p className="font-bold text-[#1a2e4a] text-base">{printIdDriver.firstName} {printIdDriver.lastName}</p>
                  <p className="text-xs text-gray-500 font-mono">{printIdDriver.driverNo}</p>
                </div>
              </div>
              {/* Fields */}
              {[
                { label: 'License No.', value: printIdDriver.licenseNo },
                { label: 'Linked Operator', value: getOperatorName(printIdDriver.operatorId) },
                { label: 'Status', value: printIdDriver.status },
                { label: 'Valid Until', value: (() => {
                    const permit = getPermitForOperator(printIdDriver.operatorId);
                    return permit ? new Date(permit.expiryDate).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'}) : '—';
                  })()
                },
              ].map(r => (
                <div key={r.label} className="flex justify-between text-sm border-b border-dashed border-gray-200 py-1">
                  <span className="text-gray-500">{r.label}</span>
                  <span className="font-semibold text-[#1a2e4a] capitalize">{r.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 px-6 pb-5 no-print">
            <button onClick={() => setPrintIdDriver(null)} className="btn-outline text-sm px-5 py-2">Close</button>
            <button onClick={() => window.print()} className="btn-primary text-sm px-5 py-2">Print</button>
          </div>
        </div>
      </div>
    )}
    ```
  - **TypeScript pitfall**: `window.print()` returns `void` — no issue.

  **Files**: `src/pages/admin/Drivers.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors.

---

- [ ] 4. **Permits.tsx** — Add Renew Permit modal, Expiry countdown badge, Batch renew button.

  **New imports**:
  - `FaSync` or `FaRedo` from `react-icons/fa` (use `FaSync` — already in SMS.tsx so it exists in the installed version; `FaRedo` also works).
  - `FaExclamationCircle` from `react-icons/fa` for batch confirm dialog icon.

  **New state variables**:
  ```ts
  const [renewItem, setRenewItem]           = useState<Permit | null>(null);
  const [renewMethod, setRenewMethod]       = useState<'cash' | 'gcash' | 'maya'>('cash');
  const [renewBanner, setRenewBanner]       = useState('');
  const [batchConfirmOpen, setBatchConfirmOpen] = useState(false);
  ```

  **Helper — expiry countdown**:
  ```ts
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiryCountdown = (expiryDate: string): { days: number; label: string; cls: string } => {
    const exp = new Date(expiryDate);
    exp.setHours(0, 0, 0, 0);
    const diff = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0)  return { days: diff, label: `${Math.abs(diff)}d ago`, cls: 'bg-red-100 text-red-600' };
    if (diff === 0) return { days: 0,   label: 'Today',                 cls: 'bg-red-100 text-red-600' };
    if (diff <= 30) return { days: diff, label: `${diff}d left`,        cls: 'bg-amber-100 text-amber-700' };
    return { days: diff,  label: `${diff}d left`,                       cls: 'bg-green-100 text-green-700' };
  };
  ```

  **Feature 1 — Renew Permit button**
  - In row actions, add after the Print button (before the Delete button):
    ```tsx
    {(p.status === 'expiring_soon' || p.status === 'expired') && (
      <button onClick={() => { setRenewItem(p); setRenewMethod('cash'); }}
        className="p-1.5 rounded hover:bg-green-50 text-green-500 hover:text-green-700 transition-colors" title="Renew">
        <FaSync size={12}/>
      </button>
    )}
    ```
  - Renew modal: shows current expiry, new expiry (`expiryDate + 1 year`), renewal fee ₱850, payment method selector. Confirm button calls `handleRenew`.
  - `handleRenew`:
    ```ts
    const handleRenew = () => {
      if (!renewItem) return;
      const newExpiry = new Date(renewItem.expiryDate);
      newExpiry.setFullYear(newExpiry.getFullYear() + 1);
      const newExpiryStr = newExpiry.toISOString().split('T')[0];
      setPermits(prev => prev.map(p =>
        p.id === renewItem.id
          ? { ...p, expiryDate: newExpiryStr, status: 'active' as const, type: 'renewal' as const }
          : p
      ));
      setRenewItem(null);
      setRenewBanner(`Permit ${renewItem.permitNo} renewed successfully.`);
      setTimeout(() => setRenewBanner(''), 3000);
    };
    ```

  **Feature 2 — Expiry countdown in table**
  - In the Expiry `<td>`, below the existing date text, add:
    ```tsx
    const cd = expiryCountdown(p.expiryDate);
    // ...
    <td className="px-4 py-3 whitespace-nowrap">
      <span className="text-gray-500 block">
        {new Date(p.expiryDate).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'2-digit'})}
      </span>
      <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-xs font-semibold ${cd.cls}`}>
        {cd.label}
      </span>
    </td>
    ```
  - Compute `cd` before each `<tr>` render (inside the `.map(p => { const cd = expiryCountdown(p.expiryDate); ... })`).

  **Feature 3 — Batch renew button**
  - In the page header button group, add:
    ```tsx
    {tabCount('expiring_soon') > 0 && (
      <button onClick={() => setBatchConfirmOpen(true)}
        className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white px-3 py-2 rounded-lg text-xs font-semibold transition-colors">
        <FaSync size={11}/> Renew All Expiring
      </button>
    )}
    ```
  - Confirmation dialog modal:
    ```tsx
    {batchConfirmOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-7 text-center">
          <div className="text-4xl mb-3">🔄</div>
          <h3 className="font-bold text-[#1a2e4a] text-lg mb-2">Renew All Expiring Permits?</h3>
          <p className="text-gray-500 text-sm mb-6">
            Renew {tabCount('expiring_soon')} expiring permit(s)? This will set their expiry to +1 year from today and status to active.
          </p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => setBatchConfirmOpen(false)} className="btn-outline text-sm px-5 py-2">Cancel</button>
            <button onClick={handleBatchRenew} className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2 rounded text-sm font-semibold transition-colors">Confirm</button>
          </div>
        </div>
      </div>
    )}
    ```
  - `handleBatchRenew`:
    ```ts
    const handleBatchRenew = () => {
      const newExpiry = new Date();
      newExpiry.setFullYear(newExpiry.getFullYear() + 1);
      const newExpiryStr = newExpiry.toISOString().split('T')[0];
      setPermits(prev => prev.map(p =>
        p.status === 'expiring_soon'
          ? { ...p, expiryDate: newExpiryStr, status: 'active' as const, type: 'renewal' as const }
          : p
      ));
      setBatchConfirmOpen(false);
      setRenewBanner(`All expiring permits renewed successfully.`);
      setTimeout(() => setRenewBanner(''), 3000);
    };
    ```
  - Render `renewBanner` as a green success banner near the top of the page (same pattern as other pages).

  **TypeScript pitfalls**:
  - `status: 'active' as const` and `type: 'renewal' as const` are required because without `as const`, TypeScript widens the string to `string`, which does not satisfy `Permit['status']`.
  - `expiryCountdown` must be declared before its usage in the JSX. Place it inside the component body above `return`.

  **Files**: `src/pages/admin/Permits.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors.

---

- [ ] 5. **Payments.tsx** — Add e-Wallet reference field, Today's collection card, Confirm All Pending button, Auto OR number.

  **New imports**:
  - No new package imports needed.
  - `FaClipboardCheck` from `react-icons/fa` for Confirm All button icon.

  **New state variables**:
  ```ts
  const [eWalletRef, setEWalletRef]           = useState('');
  const [confirmAllOpen, setConfirmAllOpen]   = useState(false);
  ```

  **Extend `initForm`**: The existing `initForm` has `remarks: ''`. The e-wallet ref is tracked separately via `eWalletRef` state and merged into remarks on save.

  **Feature 1 — e-Wallet reference number field**
  - In the Record Payment modal, after the Method select, add a conditional block:
    ```tsx
    {(form.method === 'gcash' || form.method === 'maya') && (
      <div>
        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
          e-Wallet Reference No. <span className="text-red-500">*</span>
        </label>
        <input className={`input-field text-sm py-2 ${errors.eWalletRef ? 'border-red-400' : ''}`}
          value={eWalletRef} onChange={e => setEWalletRef(e.target.value)}
          placeholder="e.g. GC20260101001"/>
        {errors.eWalletRef && <p className="text-red-500 text-xs mt-0.5">{errors.eWalletRef}</p>}
      </div>
    )}
    ```
  - In `validate()`, add:
    ```ts
    if ((form.method === 'gcash' || form.method === 'maya') && !eWalletRef.trim()) {
      e.eWalletRef = 'e-Wallet reference number is required.';
    }
    ```
  - In `handleSave()`, before creating `next`, build the final remarks:
    ```ts
    const finalRemarks = (form.method === 'gcash' || form.method === 'maya')
      ? `${form.method.toUpperCase()} Ref: ${eWalletRef}${form.remarks ? ' — ' + form.remarks : ''}`
      : form.remarks;
    ```
    Then use `finalRemarks` for `next.remarks`. After save, reset `setEWalletRef('')`.
  - Also reset `eWalletRef` when modal is opened: in the button's `onClick`, add `setEWalletRef('')`.

  **Feature 2 — Today's collection card**
  - Compute at the top of the component:
    ```ts
    const todayISO = new Date().toISOString().split('T')[0];
    const todayCollection = payments
      .filter(p => p.date === todayISO && p.status === 'confirmed')
      .reduce((s, p) => s + p.amount, 0);
    ```
  - Render a new card **before** the existing `summaryCards` grid:
    ```tsx
    <div className="rounded-xl border-2 border-[#c9a84c] bg-amber-50 p-5 flex items-center justify-between">
      <div>
        <p className="text-xs text-amber-700 font-semibold uppercase tracking-wide">Today's Collection</p>
        <p className="text-3xl font-extrabold text-[#1a2e4a]">₱{todayCollection.toLocaleString()}</p>
        <p className="text-xs text-amber-600 mt-0.5">{new Date().toLocaleDateString('en-PH',{weekday:'long',month:'long',day:'numeric'})}</p>
      </div>
      <FaMoneyBillWave className="text-[#c9a84c]" size={40}/>
    </div>
    ```
  - `FaMoneyBillWave` is already imported.

  **Feature 3 — Confirm All Pending button**
  - In the page header button group, add before the Record Payment button:
    ```tsx
    {tabCount('pending') > 0 && (
      <button onClick={() => setConfirmAllOpen(true)}
        className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-xs font-semibold transition-colors">
        <FaCheckCircle size={11}/> Confirm All Pending
      </button>
    )}
    ```
  - Confirmation dialog:
    ```tsx
    {confirmAllOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-7 text-center">
          <div className="text-4xl mb-3">✅</div>
          <h3 className="font-bold text-[#1a2e4a] text-lg mb-2">Confirm All Pending Payments?</h3>
          <p className="text-gray-500 text-sm mb-6">Confirm all {tabCount('pending')} pending payment(s)?</p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => setConfirmAllOpen(false)} className="btn-outline text-sm px-5 py-2">Cancel</button>
            <button onClick={handleConfirmAll} className="bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded text-sm font-semibold transition-colors">Confirm</button>
          </div>
        </div>
      </div>
    )}
    ```
  - `handleConfirmAll`:
    ```ts
    const handleConfirmAll = () => {
      setPayments(prev => prev.map(p =>
        p.status === 'pending' ? { ...p, status: 'confirmed' as const } : p
      ));
      setConfirmAllOpen(false);
    };
    ```

  **Feature 4 — Auto OR number for cash payments**
  - In `handleSave()`, after validation, before constructing `next`:
    ```ts
    let finalRemarks = form.remarks;
    if (form.method === 'cash' && form.status === 'confirmed') {
      const digits = String(Math.floor(10000 + Math.random() * 90000));
      const orNo = `OR-${new Date().getFullYear()}-${digits}`;
      finalRemarks = `OR: ${orNo}${form.remarks ? ' — ' + form.remarks : ''}`;
    }
    ```
  - Use `finalRemarks` for `next.remarks`.
  - **TypeScript pitfall**: Combine features 1 and 4 so there is one `finalRemarks` computation:
    ```ts
    let finalRemarks = form.remarks;
    if ((form.method === 'gcash' || form.method === 'maya') && eWalletRef.trim()) {
      finalRemarks = `${form.method.toUpperCase()} Ref: ${eWalletRef}${form.remarks ? ' — ' + form.remarks : ''}`;
    } else if (form.method === 'cash' && form.status === 'confirmed') {
      const digits = String(Math.floor(10000 + Math.random() * 90000));
      const orNo = `OR-${new Date().getFullYear()}-${digits}`;
      finalRemarks = `OR: ${orNo}${form.remarks ? ' — ' + form.remarks : ''}`;
    }
    ```

  **Files**: `src/pages/admin/Payments.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors.

---

- [ ] 6. **SMS.tsx** — Add scheduled SMS toggle, Delivery rate card, Template editor, By-operator filter.

  **New imports**:
  - `FaClock` from `react-icons/fa` (for scheduled status icon).

  **New state variables**:
  ```ts
  // Mutable templates (copy of TEMPLATES object so user edits don't affect the const)
  const [templates, setTemplates] = useState<Record<MsgType, string>>({ ...TEMPLATES });
  const [editingTemplate, setEditingTemplate] = useState<MsgType | null>(null);
  const [templateDraft, setTemplateDraft]     = useState('');

  // Compose: schedule toggle
  const [sendMode, setSendMode]       = useState<'now' | 'schedule'>('now');
  const [scheduleAt, setScheduleAt]   = useState('');

  // By-operator filter for SMS log
  const [operatorFilter, setOperatorFilter] = useState('all');
  ```

  **Feature 1 — Scheduled SMS toggle**
  - In the Compose modal, after the Message textarea, add a "Send Mode" row:
    ```tsx
    <div>
      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Send</label>
      <div className="flex gap-2">
        <button onClick={() => setSendMode('now')}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors ${sendMode === 'now' ? 'bg-[#1a2e4a] text-white border-[#1a2e4a]' : 'bg-white text-gray-600 border-gray-300'}`}>
          Send Now
        </button>
        <button onClick={() => setSendMode('schedule')}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors ${sendMode === 'schedule' ? 'bg-[#1a2e4a] text-white border-[#1a2e4a]' : 'bg-white text-gray-600 border-gray-300'}`}>
          Schedule
        </button>
      </div>
      {sendMode === 'schedule' && (
        <input type="datetime-local" className="input-field text-sm py-2 mt-2"
          value={scheduleAt} onChange={e => setScheduleAt(e.target.value)}/>
      )}
    </div>
    ```
  - In `sendSMS()`, change the status and sentAt based on mode:
    ```ts
    const isScheduled = sendMode === 'schedule' && !!scheduleAt;
    const newLog: SmsLog = {
      id: logs.length + 1,
      recipient: cName,
      phone: cTo,
      message: cMsg,
      type: cType,
      status: isScheduled ? 'pending' : 'sent',
      sentAt: isScheduled ? scheduleAt : new Date().toISOString(),
    };
    ```
  - After close, reset: `setSendMode('now'); setScheduleAt('');`.
  - In the SMS log table status column, for `pending` items add a `<FaClock size={10}/>` icon inline before the status text:
    ```tsx
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusStyle[l.status]}`}>
      {l.status === 'pending' && <FaClock size={9}/>}
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70"/>
      {l.status}
    </span>
    ```

  **Feature 2 — Delivery rate card**
  - Compute: `const deliveryRate = logs.length > 0 ? Math.round((logs.filter(l => l.status === 'sent').length / logs.length) * 100) : 0;`
  - Add a 4th summary card in the grid (change `grid-cols-1 sm:grid-cols-3` to `grid-cols-1 sm:grid-cols-4`):
    ```tsx
    <div className="bg-blue-50 rounded-xl border border-blue-100 shadow-sm p-5">
      <p className="text-xs text-blue-600 font-medium uppercase tracking-wide mb-1">Delivery Rate</p>
      <p className="text-3xl font-extrabold text-blue-700">{deliveryRate}%</p>
      <p className="text-xs text-blue-400 mt-1">sent / total</p>
    </div>
    ```

  **Feature 3 — Template editor**
  - Replace the static template display with an editable version. The `TEMPLATES` const remains for initial data; `templates` state holds the live values.
  - For each template row:
    ```tsx
    {(Object.entries(templates) as [MsgType, string][]).map(([type, msg]) => (
      <div key={type} className="flex items-start gap-3 p-3 bg-[#f4f6f9] rounded-lg border border-gray-100">
        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold whitespace-nowrap flex-shrink-0 ${typeStyle[type]}`}>
          {type.replace(/_/g,' ')}
        </span>
        {editingTemplate === type ? (
          <div className="flex-1 space-y-2">
            <textarea className="input-field text-xs py-1.5 resize-none w-full" rows={3}
              value={templateDraft} onChange={e => setTemplateDraft(e.target.value)}/>
            <button onClick={() => { setTemplates(prev => ({ ...prev, [type]: templateDraft })); setEditingTemplate(null); }}
              className="text-xs bg-[#1a2e4a] text-white px-3 py-1 rounded font-semibold hover:bg-[#243d60]">
              Save
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs text-gray-600 leading-relaxed flex-1">{msg}</p>
            <button onClick={() => { setEditingTemplate(type); setTemplateDraft(msg); }}
              className="text-xs text-[#c9a84c] hover:underline font-semibold flex-shrink-0">
              Edit
            </button>
          </>
        )}
      </div>
    ))}
    ```
  - `handleTypeChange` now reads from `templates` state: `setCMsg(templates[t]);`.
  - **TypeScript pitfall**: `Object.entries(templates)` returns `[string, string][]`. Cast as `[MsgType, string][]` — the same cast already used for `TEMPLATES` in the original code.

  **Feature 4 — By-operator filter**
  - Compute unique recipient values:
    ```ts
    const uniqueRecipients = Array.from(new Set(logs.map(l => l.recipient)));
    ```
  - Add a dropdown in the SMS log filter toolbar (after the type filter select):
    ```tsx
    <select className="input-field text-xs py-1.5 w-40 bg-white" value={operatorFilter} onChange={e => setOperatorFilter(e.target.value)}>
      <option value="all">All Operators</option>
      {uniqueRecipients.map(r => <option key={r} value={r}>{r}</option>)}
    </select>
    ```
  - Update `filtered` to also apply this filter:
    ```ts
    const filtered = logs
      .filter(l => activeTab === 'all' || l.status === activeTab)
      .filter(l => typeFilter === 'all' || l.type === typeFilter)
      .filter(l => operatorFilter === 'all' || l.recipient === operatorFilter)
      .filter(l => `${l.recipient} ${l.phone}`.toLowerCase().includes(search.toLowerCase()));
    ```

  **Files**: `src/pages/admin/SMS.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors.

---

- [ ] 7. **Reports.tsx** — Add Print Report button, Top 5 Operators by Revenue, Collection efficiency bar, Date range filter.

  **New imports**:
  - `FaPrint` from `react-icons/fa`.

  **New state variables**: None — all computed values.

  **Feature 1 — Print Report button**
  - In the page header button group (after the PDF button), add:
    ```tsx
    <button onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 bg-[#1a2e4a] hover:bg-[#243d60] text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
      <FaPrint size={12}/> Print Report
    </button>
    ```

  **Feature 2 — Top 5 Operators by Revenue**
  - Compute:
    ```ts
    const operatorRevenue = mockOperators.map(op => ({
      op,
      total: mockPayments
        .filter(p => p.operatorId === op.id && p.status === 'confirmed')
        .reduce((s, p) => s + p.amount, 0),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
    const maxOpRevenue = Math.max(...operatorRevenue.map(o => o.total), 1);
    ```
  - Render a new card section after the Permit Status Distribution section:
    ```tsx
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
      <h2 className="font-bold text-[#1a2e4a] text-sm mb-4">Top 5 Operators by Revenue</h2>
      <div className="space-y-3">
        {operatorRevenue.map((item, idx) => {
          const pct = Math.round((item.total / maxOpRevenue) * 100);
          return (
            <div key={item.op.id} className="flex items-center gap-3">
              <span className="text-xs font-bold text-gray-400 w-4">{idx + 1}</span>
              <div className="flex-1">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-[#1a2e4a]">{item.op.firstName} {item.op.lastName}</span>
                  <span className="font-bold text-[#1a2e4a]">₱{item.total.toLocaleString()}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className="h-2 rounded-full bg-[#c9a84c]" style={{ width: `${pct}%` }}/>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
    ```
  - **TypeScript pitfall**: `Math.max(...[])` would be `-Infinity`; guard with `Math.max(...operatorRevenue.map(o => o.total), 1)` to ensure at least 1.

  **Feature 3 — Collection efficiency progress bar**
  - Compute:
    ```ts
    const paidPermits     = mockPermits.filter(p => p.paymentStatus === 'paid').length;
    const efficiencyPct   = Math.round((paidPermits / (mockPermits.length || 1)) * 100);
    ```
  - Render after the Top 5 Operators section:
    ```tsx
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
      <h2 className="font-bold text-[#1a2e4a] text-sm mb-3">Collection Efficiency</h2>
      <p className="text-xs text-gray-500 mb-3">{paidPermits} of {mockPermits.length} issued permits have been paid</p>
      <div className="w-full bg-gray-100 rounded-full h-4 relative">
        <div className="h-4 rounded-full bg-[#1a2e4a] transition-all" style={{ width: `${efficiencyPct}%` }}/>
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-white">{efficiencyPct}%</span>
      </div>
    </div>
    ```

  **Feature 4 — Date range filter that actually filters**
  - Define date cutoffs inside the component (after `const [dateRange, setDateRange]`):
    ```ts
    const now = new Date();
    const rangeCutoff: Date = (() => {
      if (dateRange === 'last6')  { const d = new Date(now); d.setMonth(d.getMonth() - 6); return d; }
      if (dateRange === 'last12') { const d = new Date(now); d.setMonth(d.getMonth() - 12); return d; }
      // ytd
      return new Date(now.getFullYear(), 0, 1);
    })();
    ```
  - Filter `confirmedPayments`:
    ```ts
    const confirmedPayments = mockPayments.filter(p =>
      p.status === 'confirmed' && new Date(p.date) >= rangeCutoff
    );
    ```
  - Filter `barangayData` revenue: in the `barangayData` map, filter the payments by date:
    ```ts
    revenue: mockPayments.filter(p =>
      opIds.includes(p.operatorId) && p.status === 'confirmed' && new Date(p.date) >= rangeCutoff
    ).reduce((s, p) => s + p.amount, 0),
    ```
  - Filter permits for `activePermits`, `expiringSoon`, `expired` by `issuedDate`:
    ```ts
    const rangePermits    = mockPermits.filter(p => new Date(p.issuedDate) >= rangeCutoff);
    const activePermits   = rangePermits.filter(p => p.status === 'active').length;
    const expiringSoon    = rangePermits.filter(p => p.status === 'expiring_soon').length;
    const expired         = rangePermits.filter(p => p.status === 'expired').length;
    ```
  - **Note**: `totalRevenue` and summary stats now react to the date range since they derive from filtered `confirmedPayments`.

  **Files**: `src/pages/admin/Reports.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors.

---

- [ ] 8. **Settings.tsx** — Add Audit Log tab, Fee schedule in System tab, Email notifications in SMS/API tab.

  **New imports**:
  - `FaHistory` from `react-icons/fa`.
  - `feeSchedule` from `../../data/mockData`.

  **Extend Tab type**:
  ```ts
  type Tab = 'profile' | 'security' | 'system' | 'sms' | 'audit';
  ```

  **New state variables**:
  ```ts
  // Fee schedule
  const [fees, setFees] = useState({
    operatorPermit: feeSchedule.operatorPermit,
    driverPermit:   feeSchedule.driverPermit,
    penalty:        feeSchedule.penalty,
    sticker:        feeSchedule.sticker,
  });

  // Email notifications (in SMS/API tab)
  const [emailNotifEnabled, setEmailNotifEnabled] = useState(false);
  const [adminEmail, setAdminEmail]               = useState('admin@naujan.gov.ph');
  ```

  **Feature 1 — Audit Log tab**
  - Add to the `tabs` array:
    ```ts
    { id: 'audit' as Tab, label: 'Audit Log', icon: <FaHistory size={13}/> },
    ```
  - Hardcoded audit entries (define as a `const` outside the component, typed as array of `{action:string; user:string; timestamp:string; ip:string}`):
    ```ts
    const AUDIT_ENTRIES: { action: string; user: string; timestamp: string; ip: string }[] = [
      { action: 'Permit TP-2024-001 renewed',               user: 'BPLD Administrator', timestamp: '2026-01-15 09:12:03', ip: '192.168.1.100' },
      { action: 'SMS sent to Juan Dela Cruz',               user: 'BPLD Administrator', timestamp: '2026-01-15 09:14:22', ip: '192.168.1.100' },
      { action: 'Payment PAY-2024-010 confirmed',           user: 'BPLD Administrator', timestamp: '2026-01-14 14:30:11', ip: '192.168.1.102' },
      { action: 'Operator OP-2024-003 status changed',      user: 'BPLD Administrator', timestamp: '2026-01-14 11:05:49', ip: '192.168.1.100' },
      { action: 'Permit TP-2024-004 issued',                user: 'BPLD Administrator', timestamp: '2026-01-13 10:22:00', ip: '192.168.1.100' },
      { action: 'Driver DR-2024-006 deactivated',           user: 'BPLD Administrator', timestamp: '2026-01-12 16:00:35', ip: '192.168.1.103' },
      { action: 'Bulk SMS sent to 3 operators',             user: 'BPLD Administrator', timestamp: '2026-01-12 09:00:01', ip: '192.168.1.100' },
      { action: 'Fee schedule updated',                     user: 'BPLD Administrator', timestamp: '2026-01-11 13:45:00', ip: '192.168.1.100' },
      { action: 'Admin password changed',                   user: 'BPLD Administrator', timestamp: '2026-01-10 08:30:00', ip: '192.168.1.100' },
      { action: 'Report "Q4 2025 Summary" generated',       user: 'BPLD Administrator', timestamp: '2026-01-10 07:55:12', ip: '192.168.1.100' },
    ];
    ```
  - Render when `activeTab === 'audit'`:
    ```tsx
    {activeTab === 'audit' && (
      <div>
        <h3 className="font-bold text-[#1a2e4a] text-sm flex items-center gap-2 mb-4">
          <FaHistory className="text-[#c9a84c]"/> Audit Log
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f6f9] border-b border-gray-100">
              <tr>
                {['Action','User','Timestamp','IP Address'].map(h => (
                  <th key={h} className="text-left text-gray-500 font-semibold px-4 py-2.5 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {AUDIT_ENTRIES.map((e, i) => (
                <tr key={i} className="hover:bg-[#f9fafb] transition-colors">
                  <td className="px-4 py-3 font-medium text-[#1a2e4a]">{e.action}</td>
                  <td className="px-4 py-3 text-gray-600">{e.user}</td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap font-mono">{e.timestamp}</td>
                  <td className="px-4 py-3 text-gray-500 font-mono">{e.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
    ```
  - **TypeScript pitfall**: `AUDIT_ENTRIES` must be declared outside the component or at the module level, since it is a `const` and does not need component scope.

  **Feature 2 — Fee schedule in System tab**
  - After the Portal Controls `<div>` section in the `activeTab === 'system'` block, add:
    ```tsx
    <div className="border-t border-gray-100 pt-5 space-y-3">
      <h3 className="font-bold text-[#1a2e4a] text-sm mb-3">Fee Schedule</h3>
      <div className="grid grid-cols-2 gap-4">
        {([
          { key: 'operatorPermit' as const, label: 'Operator Permit Fee (₱)' },
          { key: 'driverPermit'   as const, label: 'Driver Permit Fee (₱)' },
          { key: 'penalty'        as const, label: 'Penalty Fee (₱)' },
          { key: 'sticker'        as const, label: 'Sticker Fee (₱)' },
        ] as const).map(f => (
          <div key={f.key}>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{f.label}</label>
            <input type="number" className="input-field text-sm py-2"
              value={fees[f.key]}
              onChange={e => setFees(prev => ({ ...prev, [f.key]: Number(e.target.value) }))}/>
          </div>
        ))}
      </div>
      <button onClick={() => triggerSave('Fee schedule')} className="btn-primary text-sm px-6 py-2.5">
        <FaSave size={12}/> Save Fee Schedule
      </button>
    </div>
    ```
  - **TypeScript pitfall**: The `as const` on the array elements ensures `key` is typed as the literal string union `'operatorPermit' | 'driverPermit' | 'penalty' | 'sticker'`, making `fees[f.key]` valid. Without it, `key` widens to `string` and TypeScript will complain about indexing.

  **Feature 3 — Email notifications in SMS/API tab**
  - After the Test SMS section in `activeTab === 'sms'`, add:
    ```tsx
    <div className="border-t border-gray-100 pt-4 space-y-3">
      <h3 className="font-bold text-[#1a2e4a] text-sm mb-3">Email Notifications</h3>
      <ToggleRow
        label="Enable Email Notifications"
        sub="Receive important alerts via email."
        on={emailNotifEnabled}
        onChange={() => setEmailNotifEnabled(v => !v)}
      />
      {emailNotifEnabled && (
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Admin Notification Email</label>
          <input type="email" className="input-field text-sm py-2"
            value={adminEmail}
            onChange={e => setAdminEmail(e.target.value)}
            placeholder="admin@naujan.gov.ph"/>
        </div>
      )}
    </div>
    ```

  **Files**: `src/pages/admin/Settings.tsx`

  **Verify**: `npx tsc --noEmit` — 0 errors. `npx vite build` — succeeds.

---

## Final verification

After all 8 files are edited:

```
npx tsc --noEmit
npx vite build
```

Both must complete with 0 errors. If `tsc` reports errors, fix them before running `vite build`.

---

## Common TypeScript pitfalls summary (applies to all files)

1. **Narrowing with `as const`**: Whenever setting `status` or `type` on a `Permit` or `Payment` object inside a spread update, use `'active' as const`, `'renewal' as const`, `'confirmed' as const` etc. Without `as const`, TypeScript infers `string` which is wider than the union type in the interface.

2. **`useState` initial type**: Always provide an explicit generic: `useState<SmsLog[]>(...)`, `useState<Permit | null>(null)`, etc. Never rely on inference from `null` initial values — TypeScript infers `null` without the generic and all subsequent usage fails.

3. **Object index access with literal keys**: When indexing an object with a computed key (e.g. `fees[f.key]`), the key must be typed as a keyof the object. Use `as const` on array literals or explicit type annotations.

4. **`Array.from(new Set(...))` return type**: Returns `T[]` where `T` is inferred from the array — no pitfall, but confirm the value passed to `new Set` is `string[]` not `(string | undefined)[]`. Use `.filter(Boolean)` or non-null assertion if needed.

5. **Variable shadowing**: In Drivers.tsx, the outer-scope `expiring` variable (from `licExpiring`) and the row-loop variable must have different names. Use `rowExpiring` / `rowExpired` for the per-row booleans.

6. **`window.print()` in event handlers**: Returns `void`. No assignment needed. No TypeScript issue.

7. **`Math.max` with spread on empty array**: Always pass a fallback: `Math.max(...arr.map(...), 1)` to avoid `-Infinity`.
