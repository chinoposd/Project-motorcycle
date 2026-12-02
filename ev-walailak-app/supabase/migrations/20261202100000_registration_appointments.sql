create table public.registration_slots (
  id uuid primary key default gen_random_uuid(), starts_at timestamptz not null, ends_at timestamptz not null,
  capacity integer not null check (capacity between 1 and 100), location text not null check (length(trim(location)) between 1 and 200),
  is_open boolean not null default true, created_at timestamptz not null default now(),
  check (ends_at > starts_at), unique (starts_at, ends_at)
);
create table public.registration_appointments (
  id uuid primary key default gen_random_uuid(), slot_id uuid not null references public.registration_slots(id),
  user_id uuid not null references auth.users(id), status text not null default 'booked' check (status in ('booked','cancelled')),
  created_at timestamptz not null default now(), cancelled_at timestamptz
);
create unique index registration_one_booking_per_user on public.registration_appointments(user_id) where status = 'booked';
alter table public.registration_slots enable row level security;
alter table public.registration_appointments enable row level security;
revoke all on public.registration_slots, public.registration_appointments from anon, authenticated;

create function public.registration_slots_list() returns jsonb language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'starts_at',s.starts_at,'ends_at',s.ends_at,'location',s.location,'capacity',s.capacity,'remaining',greatest(0,s.capacity - (select count(*) from public.registration_appointments a where a.slot_id=s.id and a.status='booked'))) order by s.starts_at),'[]'::jsonb)
  from public.registration_slots s where auth.uid() is not null and s.is_open and s.starts_at > now();
$$;
create function public.registration_my_booking() returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('id',a.id,'slot_id',s.id,'starts_at',s.starts_at,'ends_at',s.ends_at,'location',s.location) from public.registration_appointments a join public.registration_slots s on s.id=a.slot_id where a.user_id=auth.uid() and a.status='booked' and s.ends_at>now() limit 1;
$$;
create function public.registration_book(p_slot_id uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.registration_slots%rowtype; result uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status in ('Pending','Approved')) then raise exception 'บัญชีไม่สามารถนัดลงทะเบียนได้'; end if;
 select * into s from public.registration_slots where id=p_slot_id for update;
 if not found or not s.is_open or s.starts_at<=now() then raise exception 'รอบนี้ปิดรับแล้ว'; end if;
 if (select count(*) from public.registration_appointments a where a.slot_id=s.id and a.status='booked') >= s.capacity then raise exception 'รอบนี้เต็มแล้ว'; end if;
 update public.registration_appointments a set status='cancelled',cancelled_at=now() where a.user_id=auth.uid() and a.status='booked' and exists(select 1 from public.registration_slots old where old.id=a.slot_id and old.ends_at<=now());
 insert into public.registration_appointments(slot_id,user_id) values(p_slot_id,auth.uid()) returning id into result;
 return result;
exception when unique_violation then raise exception 'คุณมีนัดหมายอยู่แล้ว กรุณายกเลิกก่อนเลือกใหม่';
end $$;
create function public.registration_cancel(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
 update public.registration_appointments a set status='cancelled', cancelled_at=now() where a.id=p_id and a.user_id=auth.uid() and a.status='booked' and exists(select 1 from public.registration_slots s where s.id=a.slot_id and s.starts_at>now());
 if not found then raise exception 'ไม่พบนัดหมายที่ยกเลิกได้'; end if;
end $$;
create function public.registration_create_slot(p_start timestamptz,p_end timestamptz,p_capacity integer,p_location text) returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='Admin' and p.account_status='Approved') then raise exception 'เฉพาะผู้ดูแลระบบที่ได้รับอนุมัติ'; end if;
 if p_start<=now() then raise exception 'กรุณาเลือกเวลาในอนาคต'; end if;
 insert into public.registration_slots(starts_at,ends_at,capacity,location) values(p_start,p_end,p_capacity,trim(p_location)) returning id into result; return result;
end $$;
create function public.registration_admin_attendees(p_slot_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('Admin','Manager') and p.account_status='Approved') then raise exception 'ไม่มีสิทธิ์ดูรายชื่อนัดหมาย'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('name',p.full_name,'created_at',a.created_at) order by a.created_at),'[]'::jsonb) into result from public.registration_appointments a join public.profiles p on p.id=a.user_id where a.slot_id=p_slot_id and a.status='booked';
 return result;
end $$;
revoke all on function public.registration_slots_list(), public.registration_my_booking(), public.registration_book(uuid), public.registration_cancel(uuid), public.registration_create_slot(timestamptz,timestamptz,integer,text) from public, anon;
revoke all on function public.registration_admin_attendees(uuid) from public, anon;
grant execute on function public.registration_slots_list(), public.registration_my_booking(), public.registration_book(uuid), public.registration_cancel(uuid), public.registration_create_slot(timestamptz,timestamptz,integer,text) to authenticated;
grant execute on function public.registration_admin_attendees(uuid) to authenticated;
