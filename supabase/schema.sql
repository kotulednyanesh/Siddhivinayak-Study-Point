-- Siddhivinay Study Point: run in Supabase SQL Editor.
-- Auth users are created by an admin-only Edge Function; never expose service_role on the client.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Student',
  email text,
  phone text,
  role text not null default 'student' check (role in ('student','admin','owner')),
  seat_type text check (seat_type in ('Reserved','Non-Reserved')),
  valid_from date,
  valid_until date,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.fees (
  id uuid primary key default gen_random_uuid(),
  seat_type text not null check (seat_type in ('Reserved','Non-Reserved')),
  amount numeric(10,2) not null check (amount >= 0),
  billing_period text not null default 'Monthly',
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique(seat_type,billing_period)
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Study space',
  caption text,
  image_url text not null,
  uploaded_by uuid references public.profiles(id),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  quote text not null check (char_length(quote) between 5 and 300),
  seat_type text not null check (seat_type in ('Reserved','Non-Reserved')),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  tag text default 'UPDATE',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','owner')); $$;

-- Create profile automatically after a user is added by the Edge Function.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  insert into public.profiles(id,name,email,phone,role,seat_type,valid_from,valid_until)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name','Student'),
    new.email,
    new.raw_user_meta_data->>'phone',
    'student',
    nullif(new.raw_user_meta_data->>'seat_type',''),
    nullif(new.raw_user_meta_data->>'valid_from','')::date,
    nullif(new.raw_user_meta_data->>'valid_until','')::date
  ) on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.fees enable row level security;
alter table public.gallery enable row level security;
alter table public.feedback enable row level security;
alter table public.events enable row level security;

-- Profiles: a student reads/edits their own profile; staff can manage all.
create policy "profile read self or staff" on public.profiles for select to authenticated
using (id=auth.uid() or public.is_staff());
create policy "profile update self or staff" on public.profiles for update to authenticated
using (id=auth.uid() or public.is_staff())
with check (id=auth.uid() or public.is_staff());

-- Prevent students from changing their own role, seat assignment or validity dates.
-- Staff can still update these fields from the admin portal.
create or replace function public.protect_student_access_fields()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  if auth.uid() = old.id and not public.is_staff() then
    new.role := old.role;
    new.seat_type := old.seat_type;
    new.valid_from := old.valid_from;
    new.valid_until := old.valid_until;
    new.email := old.email;
  end if;
  return new;
end; $$;

drop trigger if exists protect_student_access_fields on public.profiles;
create trigger protect_student_access_fields
before update on public.profiles
for each row execute procedure public.protect_student_access_fields();
create policy "staff can insert profiles" on public.profiles for insert to authenticated
with check (public.is_staff());

-- Public can read active pricing, gallery, approved testimonials and active events.
create policy "public read active fees" on public.fees for select using (active=true or public.is_staff());
create policy "staff manage fees" on public.fees for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "public read active gallery" on public.gallery for select
using (active=true or public.is_staff());
create policy "staff manage gallery" on public.gallery for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "public read approved feedback" on public.feedback for select
using (approved=true or student_id=auth.uid() or public.is_staff());
create policy "students submit feedback" on public.feedback for insert to authenticated
with check (student_id=auth.uid() and approved=false);
create policy "staff moderate feedback" on public.feedback for update to authenticated
using (public.is_staff()) with check (public.is_staff());
create policy "staff delete feedback" on public.feedback for delete to authenticated
using (public.is_staff());

create policy "public read active events" on public.events for select
using (active=true or public.is_staff());
create policy "staff manage events" on public.events for all to authenticated
using (public.is_staff()) with check (public.is_staff());

-- Storage buckets: public read for website display; authenticated users may upload only into own folder.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
 ('study-room-photos','study-room-photos',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('student-photos','student-photos',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true, file_size_limit=5242880;

create policy "public view study room photos" on storage.objects for select
using (bucket_id='study-room-photos');
create policy "staff upload study room photos" on storage.objects for insert to authenticated
with check (bucket_id='study-room-photos' and public.is_staff());
create policy "staff update study room photos" on storage.objects for update to authenticated
using (bucket_id='study-room-photos' and public.is_staff())
with check (bucket_id='study-room-photos' and public.is_staff());
create policy "staff delete study room photos" on storage.objects for delete to authenticated
using (bucket_id='study-room-photos' and public.is_staff());

create policy "public view student photos" on storage.objects for select
using (bucket_id='student-photos');
create policy "users upload own student photo" on storage.objects for insert to authenticated
with check (bucket_id='student-photos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "users update own student photo" on storage.objects for update to authenticated
using (bucket_id='student-photos' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='student-photos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "users delete own student photo" on storage.objects for delete to authenticated
using (bucket_id='student-photos' and (storage.foldername(name))[1]=auth.uid()::text);

-- Seed examples are intentionally omitted. Add real prices from the admin portal.
-- Promote the first owner after creating their Auth user:
-- update public.profiles set role='owner' where email='YOUR_OWNER_EMAIL';
