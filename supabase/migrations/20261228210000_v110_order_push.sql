-- v110: إشعار على جوال المدير عند كل طلب اشتراك. يُطبَّق بعد v104
begin;
create extension if not exists pg_net;

create table if not exists public.admin_push (
  endpoint text primary key check (length(endpoint) < 1000),
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  created_at timestamptz not null default now());
create table if not exists public.push_conf (
  id int primary key default 1 check (id = 1),
  hook text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  pub text, priv jsonb);
insert into public.push_conf default values on conflict do nothing;
-- لا يصلهما إلا الخادم: قفل الصفوف بلا أي سياسة، وسحب الصلاحيات
alter table public.admin_push enable row level security;
alter table public.push_conf enable row level security;
revoke all on public.admin_push, public.push_conf from public, anon, authenticated;
grant select, delete on public.admin_push to service_role;
grant select, update on public.push_conf to service_role;

create or replace function public.admin_push_save(p_endpoint text, p_p256dh text, p_auth text) returns void
 language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  insert into public.admin_push(endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create or replace function public.admin_push_remove(p_endpoint text) returns void
 language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  delete from public.admin_push where endpoint = p_endpoint and user_id = auth.uid();
end $$;
revoke all on function public.admin_push_save(text, text, text), public.admin_push_remove(text) from public, anon;
grant execute on function public.admin_push_save(text, text, text), public.admin_push_remove(text) to authenticated;

-- أي خطأ هنا لا يوقف تسجيل المعلم
create or replace function public.notify_order() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
begin
  begin
    if exists (select 1 from public.admin_push) then
      perform net.http_post(
        url := 'https://uzvjzkgrfjeelvvfjqny.supabase.co/functions/v1/order-push',
        body := jsonb_build_object('mode', 'order', 'user_id', new.id),
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select hook from public.push_conf where id = 1)));
    end if;
  exception when others then raise warning 'notify_order: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.notify_order() from public, anon, authenticated;
drop trigger if exists profiles_order_new on public.profiles;
create trigger profiles_order_new after insert on public.profiles
  for each row when (new.status = 'pending' and new.role = 'teacher') execute function public.notify_order();
drop trigger if exists profiles_order_plan on public.profiles;
create trigger profiles_order_plan after update of plan_asked on public.profiles
  for each row when (new.status = 'pending' and new.plan_asked is distinct from old.plan_asked) execute function public.notify_order();
commit;
