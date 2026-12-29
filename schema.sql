-- Jalankan di Supabase SQL Editor. Buat user pertama lewat Authentication > Users,
-- lalu masukkan UUID-nya ke bagian BOOTSTRAP OWNER di bawah.
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text,
 display_name text,
 role text not null default 'member' check (role in ('owner','admin','vip','member')),
 status text not null default 'active' check (status in ('active','suspended')),
 created_at timestamptz not null default now()
);
create table if not exists public.notifications (
 id bigint generated always as identity primary key,
 title text not null,
 body text not null,
 is_global boolean not null default false,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
create table if not exists public.device_tokens (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 token text not null unique,
 platform text not null default 'android',
 created_at timestamptz not null default now()
);
create table if not exists public.tasks (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 done boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.transactions (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 kind text not null check (kind in ('income','expense')),
 amount numeric(14,2) not null,
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.notifications enable row level security;
alter table public.device_tokens enable row level security;
alter table public.tasks enable row level security;
alter table public.transactions enable row level security;

create or replace function public.my_role()
returns text language sql stable security definer set search_path=public
as $$ select role from public.profiles where id=auth.uid() and status='active' $$;

create policy "profile read self or admins" on public.profiles for select to authenticated
using (id=auth.uid() or public.my_role() in ('owner','admin'));
create policy "profile update owner only" on public.profiles for update to authenticated
using (public.my_role()='owner') with check (public.my_role()='owner');
create policy "member reads global notices" on public.notifications for select to authenticated
using (is_global=true or created_by=auth.uid());
create policy "admins create global notices" on public.notifications for insert to authenticated
with check (public.my_role() in ('owner','admin') and created_by=auth.uid() and is_global=true);
create policy "users manage own tokens" on public.device_tokens for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "users manage own tasks" on public.tasks for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "users manage own transactions" on public.transactions for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Membuat profil otomatis saat akun Auth dibuat.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$ begin
 insert into public.profiles(id,email,display_name) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'display_name','Member'));
 return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- BOOTSTRAP OWNER:
-- Setelah membuat akun pertama di Authentication > Users, jalankan query ini
-- dengan UUID akun tersebut. Jangan pernah membuka role owner dari aplikasi member.
-- update public.profiles set role='owner' where id='GANTI-DENGAN-UUID-AKUN-ANDA';
