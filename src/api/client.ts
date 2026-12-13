// ============================================================
//  Triportal API Client
//  All fetch calls go through here. Vite proxies /api → :4000
// ============================================================

const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '') + '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('triportal_token');
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

const get  = <T>(path: string)                       => request<T>(path);
const post = <T>(path: string, body: unknown)        => request<T>(path, { method: 'POST',  body: JSON.stringify(body) });
const put  = <T>(path: string, body: unknown)        => request<T>(path, { method: 'PUT',   body: JSON.stringify(body) });
const patch= <T>(path: string, body?: unknown)       => request<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) });
const del  = <T>(path: string)                       => request<T>(path, { method: 'DELETE' });

// ── Types mirroring the DB schema ───────────────────────────

export interface Operator {
  id: number;
  operator_no: string;
  first_name: string;
  last_name: string;
  middle_name: string;
  email: string;
  phone: string;
  address: string;
  birth_date: string;
  status: 'active' | 'inactive';
  registered_at: string;
}

export interface Driver {
  id: number;
  driver_no: string;
  first_name: string;
  last_name: string;
  middle_name: string;
  email: string;
  phone: string;
  address: string;
  license_no: string;
  license_expiry: string;
  operator_id: number;
  operator_name?: string;
  status: 'active' | 'inactive';
  registered_at: string;
}

export interface Tricycle {
  id: number;
  plate_no: string;
  body_no: string;
  make: string;
  model: string;
  year: number;
  operator_id: number;
  status: 'active' | 'inactive';
}

export interface NewTricycle {
  plate_no: string;
  body_no: string;
  make: string;
  model: string;
  year: number;
  operator_id?: number;
}

export interface Permit {
  id: number;
  permit_no: string;
  operator_id: number;
  tricycle_id: number | null;
  driver_id?: number | null;
  type: 'new' | 'renewal';
  routing: string;
  issued_date: string;
  expiry_date: string;
  status: 'active' | 'expiring_soon' | 'expired' | 'pending';
  fee: number;
  payment_status: 'paid' | 'pending' | 'unpaid';
  operator_name?: string;
  operator_phone?: string;
  operator_address?: string;
  plate_no?: string;
  body_no?: string;
  make?: string;
  model?: string;
  year?: string;
  days_until_expiry?: number;
}

export interface Payment {
  id: number;
  reference_no: string;
  or_number: string | null;
  permit_id: number;
  operator_id: number;
  driver_id?: number | null;
  amount: number;
  method: 'gcash' | 'maya' | 'cash' | 'bank';
  ewallet_ref: string | null;
  bank_ref: string | null;
  status: 'pending' | 'paid' | 'failed' | 'verified';
  payment_date: string;
  remarks: string | null;
  permit_no?: string;
  operator_name?: string;
}

export interface GCashMethod {
  enabled: boolean;
  accountName: string;
  mobile: string;
  instructions: string;
  qrUrl: string;
}

export interface AdminNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  permit_id: number | null;
  permit_no?: string;
  read_at: string | null;
  created_at: string;
}

export interface SmsLog {
  id: number;
  recipient: string;
  phone: string;
  message: string;
  type: 'expiry_reminder' | 'renewal_notice' | 'payment_confirmation' | 'custom';
  status: 'sent' | 'failed' | 'pending' | 'scheduled';
  operator_id: number | null;
  permit_no: string | null;
  scheduled_at: string | null;
  sent_at: string | null;
  error_msg: string | null;
  created_at: string;
}

export interface SummaryStats {
  totalOperators: number;
  totalDrivers: number;
  totalPermits: number;
  activePermits: number;
  expiringSoon: number;
  expired: number;
  totalRevenue: number;
  pendingPayments: number;
}

export interface MonthlyData {
  month: string;
  month_num: number;
  year: number;
  count?: number;
  revenue?: number;
}

export interface MethodRevenue {
  method: string;
  total: number;
}

export interface BarangayBreakdown {
  barangay: string;
  operators: number;
  active_permits: number;
  expired_permits: number;
  revenue: number;
}

export interface TopOperator {
  name: string;
  total: number;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  user_email: string;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  description: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface FeeScheduleRow {
  id: number;
  fee_type: string;
  label: string;
  amount: number;
  effective_dt: string;
}

// ── API calls ────────────────────────────────────────────────

// Operators
export const apiGetOperators   = ()            => get<Operator[]>('/operators');
export const apiCreateOperator = (b: Partial<Operator>) => post<Operator>('/operators', b);
export const apiUpdateOperator = (id: number, b: Partial<Operator>) => put<Operator>(`/operators/${id}`, b);
export const apiToggleOperator = (id: number, status: 'active' | 'inactive') =>
  patch<{ success: boolean }>(`/operators/${id}/status`, { status });

// Drivers
export const apiGetDrivers   = ()                       => get<Driver[]>('/drivers');
export const apiCreateDriver = (b: Partial<Driver>)     => post<Driver>('/drivers', b);
export const apiUpdateDriver = (id: number, b: Partial<Driver>) => put<Driver>(`/drivers/${id}`, b);
export const apiToggleDriver = (id: number, status: 'active' | 'inactive') =>
  patch<{ success: boolean }>(`/drivers/${id}/status`, { status });

// Tricycles
export const apiGetTricycles = () => get<Tricycle[]>('/tricycles');
export const apiCreateTricycle = (b: NewTricycle) => post<Tricycle>('/tricycles', b);

// Permits
export const apiGetPermits    = ()                      => get<Permit[]>('/permits');
export const apiCreatePermit  = (b: Partial<Permit>)   => post<Permit>('/permits', b);
export const apiUpdatePermit  = (id: number, b: Partial<Permit>) => put<Permit>(`/permits/${id}`, b);
export const apiDeletePermit  = (id: number)           => del<{ success: boolean }>(`/permits/${id}`);
export const apiRenewPermit   = (id: number)           => post<Permit>(`/permits/${id}/renew`, {});
export const apiRefreshStatuses = ()                   => post<{ success: boolean }>('/permits/refresh-statuses', {});

// Payments
export const apiGetPayments     = ()                      => get<Payment[]>('/payments');
export const apiCreatePayment   = (b: Partial<Payment>)  => post<Payment>('/payments', b);
export const apiConfirmPayment  = (id: number)           => patch<{ success: boolean }>(`/payments/${id}/confirm`);
export const apiDeletePayment   = (id: number)           => del<{ success: boolean }>(`/payments/${id}`);

export const apiGetPaymentMethod = () => get<GCashMethod>('/payment-methods/gcash');

// Notifications
export const apiGetNotifications = () => get<AdminNotification[]>('/notifications');
export const apiMarkNotificationRead = (id: number) => patch<{ success: boolean }>(`/notifications/${id}/read`);

// SMS
export const apiGetSmsLogs  = ()                    => get<SmsLog[]>('/sms');
export const apiSendSms     = (b: Partial<SmsLog>)  => post<SmsLog>('/sms', b);
export const apiResendSms   = (id: number)          => patch<{ success: boolean }>(`/sms/${id}/resend`);

// Stats
export const apiGetStats = () => get<SummaryStats>('/stats');

// Reports
export const apiGetMonthlyPermits  = ()  => get<MonthlyData[]>('/reports/monthly-permits');
export const apiGetMonthlyRevenue  = ()  => get<MonthlyData[]>('/reports/monthly-revenue');
export const apiGetRevenueByMethod = ()  => get<MethodRevenue[]>('/reports/revenue-by-method');
export const apiGetBarangayData    = ()  => get<BarangayBreakdown[]>('/reports/barangay-breakdown');
export const apiGetTopOperators    = ()  => get<TopOperator[]>('/reports/top-operators');

// Settings
export const apiGetSettings  = ()                            => get<Record<string, string>>('/settings');
export const apiSaveSettings = (b: Record<string, string>)  => put<{ success: boolean }>('/settings', b);
export const apiGetFees      = ()                            => get<FeeScheduleRow[]>('/fee-schedule');
export const apiSaveFees     = (b: Record<string, number>)  => put<{ success: boolean }>('/fee-schedule', b);

// Audit
export const apiGetAuditLogs = () => get<AuditLog[]>('/audit-logs');
