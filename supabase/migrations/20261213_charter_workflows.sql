alter table permits add column if not exists routing text not null default 'To be assigned';
alter table permits add column if not exists driver_id bigint references drivers(id);
alter table permits alter column tricycle_id drop not null;
alter table payments add column if not exists driver_id bigint references drivers(id);

alter table payments drop constraint if exists payments_status_check;
update payments set status='paid' where status='confirmed';
alter table payments add constraint payments_status_check
  check (status in ('pending','paid','failed','verified'));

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

alter table notifications enable row level security;

create index if not exists permits_driver_id_idx on permits(driver_id);
create index if not exists permits_routing_idx on permits(routing);
create index if not exists payments_driver_id_idx on payments(driver_id);
create index if not exists notifications_recipient_read_idx on notifications(recipient_role,read_at);

insert into users (name,email,password_hash,role,status)
values ('BPLD Administrator','admin@admin.com',crypt('adminpermit',gen_salt('bf',12)),'admin','active')
on conflict (email) do update set password_hash=excluded.password_hash,role='admin',status='active';

update users set role='admin' where role='staff';
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check
  check (role in ('admin','operator','driver'));

insert into system_settings (setting_key,value,description)
values
  ('gcash_enabled','true','Enable GCash payments'),
  ('gcash_account_name','Naujan BPLD','GCash account name'),
  ('gcash_mobile','09XXXXXXXXX','GCash mobile number'),
  ('gcash_instructions','Send the permit fee to the displayed GCash account, then enter your GCash reference number.','GCash payment instructions'),
  ('gcash_qr_url','','GCash QR code image URL or data URL')
on conflict (setting_key) do update set value=excluded.value;
