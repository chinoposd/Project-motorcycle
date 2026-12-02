-- Active roles are now User, Manager and Admin. Keep the old migrations and
-- historical audit records unchanged; this migration converts current state.
alter table public.profiles drop constraint profiles_requested_role_check;
alter table public.profiles drop constraint profiles_role_check;

update public.profiles
set requested_role = 'User',
    role = case when role in ('Student', 'Employee') then 'User' else role end;

alter table public.profiles
  add constraint profiles_requested_role_check check (requested_role = 'User'),
  add constraint profiles_role_check check (role in ('User', 'Manager', 'Admin'));

-- Audit rows are history, so retain their original roles while allowing new
-- reviews to record User. Never rewrite the actor, decision or evidence.
alter table public.admin_account_review_audit
  drop constraint admin_account_review_audit_requested_role_check,
  drop constraint admin_account_review_audit_assigned_role_check,
  add constraint admin_account_review_audit_requested_role_check
    check (requested_role in ('User', 'Student', 'Employee')),
  add constraint admin_account_review_audit_assigned_role_check
    check (assigned_role in ('User', 'Student', 'Employee'));

do $migration$
declare rule record;
begin
  for rule in select conname from pg_catalog.pg_constraint
    where conrelid = 'public.admin_announcements'::regclass
      and contype = 'c' and pg_catalog.pg_get_constraintdef(oid) like '%audience_roles%'
  loop
    execute pg_catalog.format('alter table public.admin_announcements drop constraint %I', rule.conname);
  end loop;
end;
$migration$;

update public.admin_announcements announcement
set audience_roles = array(
  select distinct case when old_role in ('Student', 'Employee') then 'User' else old_role end
  from unnest(announcement.audience_roles) old_role
  order by 1
);
alter table public.admin_announcements
  alter column audience_roles set default array['User', 'Manager', 'Admin']::text[],
  add constraint admin_announcements_audience_roles_check check (
    cardinality(audience_roles) between 1 and 3
    and audience_roles <@ array['User', 'Manager', 'Admin']::text[]
  );

-- Recompile the currently installed role-dependent routines rather than
-- restoring superseded versions from earlier migrations. CREATE OR REPLACE
-- preserves signatures, ownership, search_path, and existing EXECUTE grants.
do $migration$
declare routine record; original_definition text; revised_definition text;
begin
  for routine in select p.oid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app_ops') and p.prokind = 'f'
      and p.proname <> 'create_profile_for_new_auth_user'
  loop
    original_definition := pg_catalog.pg_get_functiondef(routine.oid);
    revised_definition := pg_catalog.replace(original_definition, '''Student'', ''Employee''', '''User''');
    revised_definition := pg_catalog.replace(revised_definition, '''Student'',''Employee''', '''User''');
    revised_definition := pg_catalog.replace(revised_definition, '''Student''', '''User''');
    revised_definition := pg_catalog.replace(revised_definition, '''Employee''', '''User''');
    revised_definition := pg_catalog.replace(revised_definition, 'Student/Employee', 'User');
    revised_definition := pg_catalog.replace(revised_definition, 'Student or Employee', 'User');
    if revised_definition <> original_definition then execute revised_definition; end if;
  end loop;
end;
$migration$;

-- Registration never trusts editable metadata for a privileged role or
-- approval. Authentication opens the website; driving remains a separate grant.
create or replace function public.create_profile_for_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id, full_name, phone, department, requested_role, role,
    account_status, driving_permission
  ) values (
    new.id,
    pg_catalog.left(coalesce(nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''), 'ผู้ใช้ใหม่'), 80),
    pg_catalog.left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 32),
    pg_catalog.left(coalesce(new.raw_user_meta_data ->> 'department', ''), 120),
    'User', 'User', 'Pending', false
  );
  return new;
end;
$$;
revoke all on function public.create_profile_for_new_auth_user() from public, anon, authenticated;
