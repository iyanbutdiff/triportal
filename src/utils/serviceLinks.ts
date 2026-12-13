import { getRoleHomePath, type UserRole } from '../context/AuthContext';

export type ServiceKey = 'application' | 'renewal' | 'payment' | 'sms';

export const getServicePath = (role: UserRole, service: ServiceKey): string => {
  if (role === 'admin' || role === 'staff') return getRoleHomePath(role);

  const section = role === 'operator'
    ? {
        application: 'account-add-tricycle',
        renewal: 'account-permits',
        payment: 'account-payments',
        sms: 'account-sms',
      }[service]
    : 'account-permits';

  return `${getRoleHomePath(role)}#${section}`;
};
