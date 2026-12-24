-- v49: أرشفة الحسابات وحذفها، طلبات المعلمين، آخر نشاط ونسبة الإنجاز، «ابدأ من جديد»، وإصلاح صلاحيات ناقصة
begin;

-- 1) إصلاحات -------------------------------------------------------------
-- النسخ اليومية السحابية لم تكن تُحفظ: الجدول والسياسات موجودة لكن الصلاحية لم تُمنح
grant select, insert, update, delete on public.snapshots to authenticated;
-- إعلان المنصة وإغلاق التسجيل لا يظهران في شاشة الدخول: السياسة موجودة والصلاحية ناقصة
grant select on public.platform_settings to anon;
-- صلاحيات لا يحتاجها المستخدمون
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
alter function public.touch_row() set search_path to 'public';
alter function public.lock_owner() set search_path to 'public';
alter function public.protect_profile() set search_path to 'public';

-- 2) الحسابات ------------------------------------------------------------
alter table public.profiles
  add column if not exists archived_at    timestamptz,
  add column if not exists archive_until  date,
  add column if not exists last_active_at timestamptz,
  add column if not exists progress       smallint check (progress between 0 and 100);
alter table public.profiles drop constraint profiles_status_check;
alter table public.profiles add constraint profiles_status_check
  check (status = any (array['pending','approved','rejected','suspended','archived']));

-- البداية: آخر حفظ معروف لمن سجّل الدخول من قبل
alter table public.profiles disable trigger profiles_protect;
update public.profiles p set last_active_at = greatest(u.last_sign_in_at,
    (select max(r.updated_at) from public.reports r where r.owner_id = p.id),
    (select f.updated_at from public.portfolios f where f.owner_id = p.id))
  from auth.users u where u.id = p.id and u.last_sign_in_at is not null and p.last_active_at is null;
alter table public.profiles enable trigger profiles_protect;

create table if not exists public.account_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('archive','delete')),
  reason text check (char_length(reason) <= 500),
  status text not null default 'open' check (status in ('open','cancelled','done','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null
);
create unique index if not exists account_requests_open on public.account_requests(user_id) where status = 'open';
create index if not exists account_requests_user on public.account_requests(user_id);

create table if not exists public.comeback_answers (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer text not null check (answer in ('hard','time','missing','bug','other')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists comeback_answers_user on public.comeback_answers(user_id);

create table if not exists public.portfolio_resets (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 6000000),
  reports integer not null default 0,
  paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index if not exists portfolio_resets_owner on public.portfolio_resets(owner_id);

alter table public.account_requests enable row level security;
alter table public.comeback_answers enable row level security;
alter table public.portfolio_resets enable row level security;
revoke all on public.account_requests, public.comeback_answers, public.portfolio_resets from anon, authenticated;
grant select on public.account_requests, public.comeback_answers to authenticated;
grant select, delete on public.portfolio_resets to authenticated;
grant insert (data, reports, paths) on public.portfolio_resets to authenticated;

create policy ar_select on public.account_requests for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy ca_select on public.comeback_answers for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy pr_select on public.portfolio_resets for select to authenticated using (owner_id = (select auth.uid()) and public.is_approved());
create policy pr_insert on public.portfolio_resets for insert to authenticated with check (owner_id = (select auth.uid()) and public.is_approved());
create policy pr_delete on public.portfolio_resets for delete to authenticated using (owner_id = (select auth.uid()) and public.is_approved());

-- 3) دوال المعلم ----------------------------------------------------------
-- يسجل وقت آخر نشاط ونسبة الإنجاز فقط، ويعيد وقت النشاط السابق
create or replace function public.touch_activity(p integer default null) returns timestamptz
language plpgsql security definer set search_path to 'public' as $$
declare prev timestamptz;
begin
  if not public.is_approved() then raise exception 'NOT_ALLOWED'; end if;
  select last_active_at into prev from public.profiles where id = auth.uid();
  update public.profiles set last_active_at = now(),
         progress = case when p is null then progress else least(100, greatest(0, p)) end
   where id = auth.uid();
  delete from public.portfolio_resets where owner_id = auth.uid() and expires_at < now();
  return prev;
end $$;

create or replace function public.request_account(p_kind text, p_reason text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_approved() then raise exception 'NOT_ALLOWED'; end if;
  if public.is_admin() then raise exception 'CANNOT_CHANGE_ADMIN'; end if;
  if p_kind is null or p_kind not in ('archive','delete') then raise exception 'BAD_KIND'; end if;
  update public.account_requests set status = 'cancelled', decided_at = now() where user_id = auth.uid() and status = 'open';
  insert into public.account_requests(user_id, kind, reason) values (auth.uid(), p_kind, left(nullif(trim(p_reason),''),500));
end $$;

create or replace function public.cancel_account_request() returns void
language sql security definer set search_path to 'public' as $$
  update public.account_requests set status = 'cancelled', decided_at = now() where user_id = auth.uid() and status = 'open';
$$;

create or replace function public.answer_comeback(p_answer text, p_note text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_approved() then raise exception 'NOT_ALLOWED'; end if;
  if (select count(*) from public.comeback_answers where user_id = auth.uid() and created_at > now() - interval '1 day') >= 3 then return; end if;
  insert into public.comeback_answers(user_id, answer, note) values (auth.uid(), p_answer, left(nullif(trim(p_note),''),500));
end $$;

-- 4) دوال المدير ----------------------------------------------------------
create or replace function public.admin_target(target uuid) returns public.profiles
language plpgsql security definer set search_path to 'public' as $$
declare r public.profiles;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if target = auth.uid() then raise exception 'CANNOT_CHANGE_SELF'; end if;
  select * into r from public.profiles where id = target for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.role = 'super_admin' then raise exception 'CANNOT_CHANGE_ADMIN'; end if;
  return r;
end $$;

create or replace function public.admin_archive(target uuid, until date, reason text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_variable
declare r public.profiles := public.admin_target(target);
begin
  if until is null or until <= current_date or until > current_date + 400 then raise exception 'BAD_DATE'; end if;
  update public.profiles set status = 'archived', archived_at = coalesce(case when r.status = 'archived' then r.archived_at end, now()),
         archive_until = until, status_reason = left(nullif(trim(reason),''),500) where id = target;
  update public.account_requests set status = 'done', decided_at = now(), decided_by = auth.uid() where user_id = target and status = 'open' and kind = 'archive';
  insert into public.audit_logs(actor_id, action, target_id, details) values (auth.uid(), 'account_archive', target, jsonb_build_object('until', until, 'reason', left(coalesce(reason,''),500)));
end $$;

create or replace function public.admin_restore(target uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare r public.profiles := public.admin_target(target);
begin
  if r.status <> 'archived' then raise exception 'BAD_STATUS'; end if;
  update public.profiles set status = 'approved', archived_at = null, archive_until = null, status_reason = null where id = target;
  insert into public.audit_logs(actor_id, action, target_id, details) values (auth.uid(), 'account_restore', target, '{}');
end $$;

create or replace function public.admin_extend(target uuid, until date) returns void
language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_variable
declare r public.profiles := public.admin_target(target);
begin
  if r.status <> 'archived' then raise exception 'BAD_STATUS'; end if;
  if until is null or until <= current_date or until > current_date + 400 then raise exception 'BAD_DATE'; end if;
  update public.profiles set archive_until = until where id = target;
  insert into public.audit_logs(actor_id, action, target_id, details) values (auth.uid(), 'account_extend', target, jsonb_build_object('until', until));
end $$;

create or replace function public.admin_reject_request(target uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.admin_target(target);
  update public.account_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid() where user_id = target and status = 'open';
  insert into public.audit_logs(actor_id, action, target_id, details) values (auth.uid(), 'request_reject', target, '{}');
end $$;

create or replace function public.admin_edit_profile(target uuid, new_name text, new_school text, new_specialty text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.admin_target(target);
  if trim(coalesce(new_name,'')) = '' then raise exception 'BAD_NAME'; end if;
  update public.profiles set full_name = left(trim(new_name),120), school = left(trim(coalesce(new_school,'')),150), specialty = left(trim(coalesce(new_specialty,'')),100) where id = target;
  insert into public.audit_logs(actor_id, action, target_id, details) values (auth.uid(), 'profile_edit', target, '{}');
end $$;

-- أعداد ما سيُحذف، تُعرض في نافذة التأكيد
create or replace function public.admin_account_counts(target uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  return jsonb_build_object(
    'reports',   (select count(*) from public.reports   where owner_id = target),
    'files',     (select count(*) from storage.objects where bucket_id = 'evidence' and split_part(name, '/', 1) = target::text),
    'snapshots', (select count(*) from public.snapshots where owner_id = target) + (select count(*) from public.portfolio_resets where owner_id = target));
end $$;

-- الحذف النهائي ينفذه الخادم (admin-delete-user) بعد نجاح هذا التحقق. يُقفل الحساب أولاً حتى لا يُرفع شيء أثناء الحذف
create or replace function public.admin_delete_check(target uuid, confirm_email text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare r public.profiles := public.admin_target(target);
begin
  if lower(trim(coalesce(confirm_email,''))) <> lower(trim(r.email)) or r.email = '' then raise exception 'EMAIL_MISMATCH'; end if;
  if r.status <> 'archived' then
    update public.profiles set status = 'archived', archived_at = now(), archive_until = current_date + 30 where id = target;
  end if;
end $$;

create or replace function public.admin_delete_log(who text, files integer) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  insert into public.audit_logs(actor_id, action, details) values (auth.uid(), 'account_delete', jsonb_build_object('name', left(who,120), 'files', files));
end $$;

do $$ declare f text; begin
  foreach f in array array['touch_activity(integer)','request_account(text,text)','cancel_account_request()','answer_comeback(text,text)',
    'admin_archive(uuid,date,text)','admin_restore(uuid)','admin_extend(uuid,date)','admin_reject_request(uuid)','admin_edit_profile(uuid,text,text,text)','admin_account_counts(uuid)','admin_delete_check(uuid,text)','admin_delete_log(text,integer)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.admin_target(uuid) from public, anon, authenticated;
end $$;
commit;
