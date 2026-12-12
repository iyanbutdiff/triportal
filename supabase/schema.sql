create extension if not exists pgcrypto;

create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('admin','staff','operator','driver')),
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
  email text,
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
  email text,
  phone text not null,
  address text not null,
  license_no text not null unique,
  license_expiry date not null,
  operator_id bigint not null references operators(id),
  status text not null default 'active',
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
  tricycle_id bigint not null references tricycles(id),
  type text not null check (type in ('new','renewal')),
  issued_date date not null,
  expiry_date date not null,
  status text not null check (status in ('active','expiring_soon','expired','pending')),
  fee numeric(10,2) not null default 850,
  payment_status text not null check (payment_status in ('paid','pending','unpaid')),
  issued_by bigint references users(id),
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id bigint generated always as identity primary key,
  reference_no text not null unique,
  permit_id bigint not null references permits(id),
  operator_id bigint not null references operators(id),
  amount numeric(10,2) not null,
  method text not null check (method in ('gcash','maya','cash','bank')),
  status text not null check (status in ('paid','pending','failed','confirmed')),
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

alter table users add constraint users_operator_fk foreign key (operator_id) references operators(id);
alter table users add constraint users_driver_fk foreign key (driver_id) references drivers(id);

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
