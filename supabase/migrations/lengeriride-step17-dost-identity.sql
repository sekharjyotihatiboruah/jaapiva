begin;

alter table public.identity_verifications alter column selfie_path drop not null;

create or replace function public.submit_identity(p_full_name text, p_id_type text, p_id_path text, p_selfie_path text) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if p_id_path is null or p_id_path not like v_uid::text || '/%' or p_selfie_path not like v_uid::text || '/%'
     or p_id_path like '%..%' or p_selfie_path like '%..%' then raise exception 'Invalid document'; end if;
  if coalesce(char_length(trim(p_full_name)), 0) not between 2 and 80 then
    raise exception 'Enter your full name as it appears on the ID';
  end if;
  insert into public.identity_verifications (user_id, full_name, id_type, id_path, selfie_path, status, reason, reviewed_by, reviewed_at, submitted_at)
  values (v_uid, trim(p_full_name), p_id_type, p_id_path, p_selfie_path, 'pending', null, null, null, now())
  on conflict (user_id) do update
    set full_name = excluded.full_name, id_type = excluded.id_type, id_path = excluded.id_path, selfie_path = excluded.selfie_path,
        status = 'pending', reason = null, reviewed_by = null, reviewed_at = null, submitted_at = now()
    where identity_verifications.status in ('rejected', 'resubmission_required');
  if not found then raise exception 'Your identity application is already active or verified'; end if;
end $$;

commit;
