create function public.registration_admin_slots() returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('Admin','Manager') and p.account_status='Approved') then raise exception 'ไม่มีสิทธิ์ดูรอบลงทะเบียน'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'starts_at',s.starts_at,'ends_at',s.ends_at,'location',s.location,'capacity',s.capacity,'is_open',s.is_open,'remaining',greatest(0,s.capacity-(select count(*) from public.registration_appointments a where a.slot_id=s.id and a.status='booked'))) order by s.starts_at),'[]'::jsonb) into result from public.registration_slots s where s.ends_at > now();
 return result;
end $$;
create function public.registration_update_slot(p_id uuid,p_start timestamptz,p_end timestamptz,p_capacity integer,p_location text,p_open boolean) returns void language plpgsql security definer set search_path = '' as $$
declare s public.registration_slots%rowtype;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='Admin' and p.account_status='Approved') then raise exception 'เฉพาะ Admin ที่ได้รับอนุมัติเท่านั้น'; end if;
 select * into s from public.registration_slots where id=p_id for update;
 if not found or s.starts_at<=now() then raise exception 'ไม่พบรอบที่แก้ไขได้'; end if;
 if exists(select 1 from public.registration_appointments a where a.slot_id=p_id and a.status='booked') then raise exception 'รอบนี้มีผู้ลงทะเบียนแล้ว กรุณาประสานผู้ลงทะเบียนก่อนแก้ไขหรือปิดรอบ'; end if;
 if p_start<=now() or p_end<=p_start or p_capacity not between 1 and 100 or length(trim(p_location)) not between 1 and 200 then raise exception 'กรุณาตรวจสอบวัน เวลา จำนวนที่รับ และสถานที่'; end if;
 update public.registration_slots set starts_at=p_start,ends_at=p_end,capacity=p_capacity,location=trim(p_location),is_open=p_open where id=p_id;
end $$;
revoke all on function public.registration_admin_slots(), public.registration_update_slot(uuid,timestamptz,timestamptz,integer,text,boolean) from public, anon;
grant execute on function public.registration_admin_slots(), public.registration_update_slot(uuid,timestamptz,timestamptz,integer,text,boolean) to authenticated;
