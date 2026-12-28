-- v104: نسختان منفصلتان. plan = النسخة المفتوحة للحساب، plan_asked = التي طلبها الزبون
begin;
alter table public.profiles add column if not exists plan text check (plan in ('quick','full'));
alter table public.profiles add column if not exists plan_asked text check (plan_asked in ('quick','full'));
-- الحسابات المعتمدة قبل الفصل تبقى كما كانت: المفصّلة
update public.profiles set plan = 'full' where status = 'approved' and plan is null;

create or replace function public.protect_profile() returns trigger
 language plpgsql set search_path to 'public' as $$
begin
  if ( new.role is distinct from old.role
    or new.status is distinct from old.status
    or new.status_reason is distinct from old.status_reason
    or new.approved_at is distinct from old.approved_at
    or new.approved_by is distinct from old.approved_by
    or new.email is distinct from old.email
    or new.id is distinct from old.id
    or new.created_at is distinct from old.created_at
    or new.plan is distinct from old.plan
    or new.plan_asked is distinct from old.plan_asked )
    and current_user not in ('postgres','supabase_admin','service_role') then
    raise exception 'NOT_ALLOWED: role/status can only be changed by a system administrator';
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.has_full() returns boolean
 language sql stable security definer set search_path to 'public' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and status = 'approved' and (plan = 'full' or role = 'super_admin'));
$$;
revoke all on function public.has_full() from public, anon;
grant execute on function public.has_full() to authenticated;

-- موافقة المدير على نسخة محددة، أو تغيير نسخة حساب معتمد
create or replace function public.admin_set_plan(target uuid, new_plan text) returns void
 language plpgsql security definer set search_path to 'public' as $$
declare r public.profiles;
begin
  if new_plan is null or new_plan not in ('quick','full') then raise exception 'BAD_PLAN'; end if;
  r := public.admin_target(target);
  if r.status = 'archived' then raise exception 'BAD_STATUS'; end if;
  update public.profiles set plan = new_plan where id = target;
  if r.status <> 'approved' then perform public.admin_set_status(target, 'approved', null); end if;
  insert into public.audit_logs(actor_id, action, target_id, details)
  values (auth.uid(), 'plan_change', target, jsonb_build_object('from', r.plan, 'to', new_plan));
end $$;
revoke all on function public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.admin_set_plan(uuid, text) to authenticated;

-- من سجّل بحساب Google يختار نسخته ويكتب جواله وهو ينتظر التفعيل
create or replace function public.set_order(p_plan text, p_phone text) returns void
 language plpgsql security definer set search_path to 'public' as $$
begin
  if p_plan is null or p_plan not in ('quick','full') then raise exception 'BAD_PLAN'; end if;
  if coalesce(p_phone,'') !~ '^[0-9+ ]{7,20}$' then raise exception 'BAD_PHONE'; end if;
  update public.profiles set plan_asked = p_plan, phone = p_phone where id = auth.uid() and status = 'pending';
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;
revoke all on function public.set_order(text, text) from public, anon;
grant execute on function public.set_order(text, text) to authenticated;

create or replace function public.handle_new_user() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
declare
  m    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  ut   text  := case when m->>'user_type' = 'f' then 'f' else 'm' end;
  ask  text  := case when m->>'plan' in ('quick','full') then m->>'plan' end;
  open boolean;
  need boolean;
  st   text;
begin
  select coalesce((value #>> '{}')::boolean, true) into open
    from public.platform_settings where key = 'registration_open';
  if open is false then
    raise exception 'REGISTRATION_CLOSED';
  end if;
  select coalesce((value #>> '{}')::boolean, false) into need
    from public.platform_settings where key = 'require_approval';
  st := case when need is true then 'pending' else 'approved' end;

  -- الدور والحالة والنسخة المفتوحة ثابتة هنا مهما أرسل المتصفح
  insert into public.profiles(id, email, full_name, phone, school, stage, specialty, edu_admin, user_type, role, status, plan_asked, plan)
  values (new.id, coalesce(new.email,''),
          left(coalesce(m->>'full_name',''),120),
          nullif(left(coalesce(m->>'phone',''),20),''),
          left(coalesce(m->>'school',''),150),
          left(coalesce(m->>'stage',''),50),
          left(coalesce(m->>'specialty',''),100),
          left(coalesce(m->>'edu_admin',''),150),
          ut, 'teacher', st, ask, case when st = 'approved' then 'quick' end);

  insert into public.registration_requests(user_id, decision, decided_at, payload)
  values (new.id, case when st = 'approved' then 'approved' end, case when st = 'approved' then now() end, jsonb_build_object(
    'full_name', left(coalesce(m->>'full_name',''),120), 'phone', left(coalesce(m->>'phone',''),20),
    'school', left(coalesce(m->>'school',''),150), 'stage', left(coalesce(m->>'stage',''),50),
    'specialty', left(coalesce(m->>'specialty',''),100), 'edu_admin', left(coalesce(m->>'edu_admin',''),150),
    'user_type', ut, 'email', new.email, 'plan', ask));

  insert into public.portfolios(owner_id, data)
  values (new.id, jsonb_build_object('meta', jsonb_build_object(
    'tname', left(coalesce(m->>'full_name',''),120),
    'sch',   left(coalesce(m->>'school',''),150),
    'edu',   left(coalesce(m->>'edu_admin',''),150),
    'sub',   left(coalesce(m->>'specialty',''),100),
    'tg', ut, 'sg', ut)))
  on conflict (owner_id) do nothing;

  insert into public.user_settings(owner_id) values (new.id) on conflict do nothing;
  return new;
end $$;

-- رابط المشاركة من مميزات المفصّلة
drop policy if exists share_links_insert on public.share_links;
create policy share_links_insert on public.share_links for insert
  with check (owner_id = auth.uid() and public.has_full()
    and (select count(*) from public.share_links s where s.owner_id = auth.uid() and not s.revoked) < 20);
commit;
