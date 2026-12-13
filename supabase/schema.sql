create extension if not exists pgcrypto;

create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('admin','operator','driver')),
  operator_id bigint,
  driver_id bigint,
  status text not null default 'active',
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists operators (
  id bigint generated always as identity primary key,
  operator_no text not null unique,
  first_name text not null,
  last_name text not null,
  middle_name text,
  email text unique,
  phone text not null,
  address text not null,
  birth_date date not null,
  status text not null default 'active',
  registered_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists drivers (
  id bigint generated always as identity primary key,
  driver_no text not null unique,
  first_name text not null,
  last_name text not null,
  middle_name text,
  email text unique,
  phone text not null,
  address text not null,
  license_no text not null unique,
  license_expiry date not null,
  operator_id bigint not null references operators(id),
  status text not null default 'active',
  registered_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists tricycles (
  id bigint generated always as identity primary key,
  plate_no text not null unique,
  body_no text not null,
  make text not null,
  model text not null,
  year integer not null,
  operator_id bigint not null references operators(id),
  status text not null default 'active'
);

create table if not exists permits (
  id bigint generated always as identity primary key,
  permit_no text not null unique,
  operator_id bigint not null references operators(id),
  tricycle_id bigint references tricycles(id),
  driver_id bigint references drivers(id),
  type text not null check (type in ('new','renewal')),
  routing text not null default 'To be assigned',
  issued_date date not null,
  expiry_date date not null,
  status text not null check (status in ('active','expiring_soon','expired','pending')),
  fee numeric(10,2) not null default 850,
  payment_status text not null check (payment_status in ('paid','pending','unpaid')),
  issued_by bigint references users(id),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id bigint generated always as identity primary key,
  reference_no text not null unique,
  permit_id bigint not null references permits(id),
  operator_id bigint not null references operators(id),
  driver_id bigint references drivers(id),
  amount numeric(10,2) not null,
  method text not null check (method in ('gcash','maya','cash','bank')),
  or_number text,
  ewallet_ref text,
  bank_ref text,
  status text not null check (status in ('pending','paid','failed','verified')),
  payment_date date not null,
  remarks text,
  created_at timestamptz not null default now()
);

create table if not exists sms_logs (
  id bigint generated always as identity primary key,
  recipient text not null,
  phone text not null,
  message text not null,
  type text not null,
  status text not null,
  operator_id bigint references operators(id),
  permit_no text,
  scheduled_at timestamptz,
  sent_at timestamptz,
  error_msg text,
  created_at timestamptz not null default now()
);

create table if not exists sms_templates (
  id bigint generated always as identity primary key,
  name text not null,
  type text not null unique,
  message text not null,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  user_id bigint references users(id),
  user_email text not null,
  action text not null,
  entity_type text,
  entity_id bigint,
  description text,
  ip_address text,
  created_at timestamptz not null default now()
);

create table if not exists system_settings (
  id bigint generated always as identity primary key,
  setting_key text not null unique,
  value text,
  description text,
  updated_at timestamptz not null default now()
);

create table if not exists notifications (
  id bigint generated always as identity primary key,
  recipient_role text not null default 'admin',
  title text not null,
  message text not null,
  type text not null,
  permit_id bigint references permits(id),
  application_user_id bigint references users(id),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists fee_schedule (
  id bigint generated always as identity primary key,
  fee_type text not null,
  label text not null,
  amount numeric(10,2) not null,
  effective_dt date not null,
  created_at timestamptz not null default now(),
  unique (fee_type,effective_dt)
);

alter table drivers add column if not exists registered_at date not null default current_date;
alter table permits add column if not exists updated_at timestamptz not null default now();
alter table permits add column if not exists routing text not null default 'To be assigned';
alter table permits add column if not exists driver_id bigint references drivers(id);
alter table permits alter column tricycle_id drop not null;
alter table payments add column if not exists driver_id bigint references drivers(id);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname='users_operator_fk'
  ) then
    alter table users add constraint users_operator_fk foreign key (operator_id) references operators(id);
  end if;
  if not exists (
    select 1 from pg_constraint where conname='users_driver_fk'
  ) then
    alter table users add constraint users_driver_fk foreign key (driver_id) references drivers(id);
  end if;
end;
$$;

update users u
set operator_id=o.id
from operators o
where u.role='operator'
  and u.operator_id is null
  and lower(u.email)=lower(o.email);

update users u
set driver_id=d.id
from drivers d
where u.role='driver'
  and u.driver_id is null
  and lower(u.email)=lower(d.email);

insert into users (name,email,password_hash,role,status)
values ('BPLD Administrator','admin@admin.com',crypt('adminpermit',gen_salt('bf',12)),'admin','active')
on conflict (email) do update set password_hash=excluded.password_hash,role='admin',status='active';

alter table operators enable row level security;
alter table drivers enable row level security;
alter table tricycles enable row level security;
alter table permits enable row level security;
alter table payments enable row level security;
alter table sms_logs enable row level security;
alter table audit_logs enable row level security;
alter table system_settings enable row level security;
alter table fee_schedule enable row level security;
alter table notifications enable row level security;

insert into sms_templates (name,type,message,active)
values
  ('Expiry Reminder','expiry_reminder','Your tricycle permit [PERMIT_NO] is expiring on [DATE]. Please visit the BPLD office to renew. - Naujan BPLD',true),
  ('Renewal Notice','renewal_notice','Your tricycle permit [PERMIT_NO] has EXPIRED. Please renew immediately to avoid penalties. - Naujan BPLD',true),
  ('Payment Confirmation','payment_confirmation','Payment of P[AMOUNT] received for permit [PERMIT_NO]. Reference: [REF_NO]. Thank you! - Naujan BPLD',true)
on conflict (type) do update set message=excluded.message,active=true;

insert into system_settings (setting_key,value,description)
values
  ('portal_name','TRIPORTAL','Display name'),
  ('municipality_name','Naujan','Municipality name'),
  ('province_name','Oriental Mindoro','Province name'),
  ('timezone','Asia/Manila','System timezone'),
  ('session_timeout_min','30','Session inactivity timeout'),
  ('maintenance_mode','false','Maintenance mode'),
  ('allow_registration','true','Allow public registration'),
  ('require_approval','true','Require permit approval'),
  ('sms_provider','Mock','SMS provider'),
  ('sms_sender_name','NAUJAN-BPLD','SMS sender name'),
  ('sms_api_key','','SMS provider key'),
  ('auto_expiry_reminder','true','Send expiry reminders'),
  ('auto_payment_confirm','true','Send payment confirmation'),
  ('admin_email','admin@admin.com','Admin email'),
  ('max_file_upload_mb','10','Maximum upload size'),
  ('gcash_enabled','true','Enable GCash payments'),
  ('gcash_account_name','Naujan BPLD','GCash account name'),
  ('gcash_mobile','09XXXXXXXXX','GCash mobile number'),
  ('gcash_instructions','Send the permit fee to the displayed GCash account, then enter your GCash reference number.','GCash payment instructions'),
  ('gcash_qr_url','','GCash QR code image URL or data URL')
on conflict (setting_key) do update set value=excluded.value;

insert into fee_schedule (fee_type,label,amount,effective_dt)
values
  ('operator_permit','Tricycle Operator Permit Fee',850.00,current_date),
  ('driver_permit','Tricycle Driver Permit Fee',450.00,current_date),
  ('penalty','Late Renewal Penalty Fee',200.00,current_date),
  ('sticker','Sticker Replacement Fee',50.00,current_date)
on conflict (fee_type,effective_dt) do update set amount=excluded.amount;
