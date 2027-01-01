-- Counting, refunding and cleaning up AI imports (docs/specs/features/28-import-limits.md). Service role only.
-- Functions that touch a set lock it before the run, in the same order as deleting a set does, so they can't deadlock.

alter table public.documents add column quota_refunded_at timestamptz;
create index documents_quota_counted_at_idx on public.documents (quota_counted_at) where quota_counted_at is not null;
create index documents_open_idx on public.documents (status) where status in ('uploaded', 'generating');

-- Moves a run from uploaded to generating. Only one caller gets true.
create function public.start_import(p_id uuid, p_owner_id uuid) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.documents set status = 'generating', generating_started_at = clock_timestamp()
  where id = p_id and owner_id = p_owner_id and status = 'uploaded';
  return found;
end $$;

-- Counts a run toward the limits, or refuses. p_per_user is null for admins, who only count toward the day.
create function public.claim_import(p_id uuid, p_per_user int, p_per_day int) returns void
language plpgsql set search_path = '' as $$
declare
  v_owner_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('claim_import')); -- claims take turns, so each one sees the one before it
  select owner_id into v_owner_id from public.documents
  where id = p_id and status = 'generating' and quota_counted_at is null for update;
  if not found then
    raise exception 'import_not_running';
  end if;
  if (select count(*) from public.documents where owner_id = v_owner_id and quota_counted_at is not null) >= p_per_user then
    raise exception 'user_limit';
  end if;
  if (select count(*) from public.documents where quota_counted_at >= date_trunc('day', clock_timestamp(), 'UTC')) >= p_per_day then
    raise exception 'day_limit';
  end if;
  update public.documents set quota_counted_at = clock_timestamp() where id = p_id;
end $$;

-- Ends a run that didn't work, and deletes its set if that is still empty. Returns false if the run was already over.
create function public.fail_import(p_id uuid, p_error text, p_refund boolean, p_input_tokens int default null, p_output_tokens int default null) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_set_id uuid;
begin
  select s.id into v_set_id from public.question_sets s join public.documents d on d.set_id = s.id where d.id = p_id for update of s;
  update public.documents set status = 'failed', error = p_error,
    quota_refunded_at = case when p_refund and quota_counted_at is not null then clock_timestamp() end,
    quota_counted_at = case when p_refund then null else quota_counted_at end,
    input_tokens = coalesce(p_input_tokens, input_tokens), output_tokens = coalesce(p_output_tokens, output_tokens)
  where id = p_id and status in ('uploaded', 'generating');
  if not found then
    return false;
  end if;
  delete from public.question_sets s where s.id = v_set_id and not exists (select 1 from public.questions q where q.set_id = s.id);
  return true;
end $$;

-- Ends runs that got stuck, whoever they belong to, so abandoned files don't stay. Returns how many.
create function public.expire_imports() returns int
language sql set search_path = '' as $$
  select count(*)::int from (
    select public.fail_import(d.id, case d.status when 'generating' then 'Generation timed out. Try again.' else 'The upload didn''t finish. Try again.' end, true) as ended
    from public.documents d
    where (d.status = 'generating' and d.generating_started_at < clock_timestamp() - interval '5 minutes')
      or (d.status = 'uploaded' and d.created_at < clock_timestamp() - interval '15 minutes')
  ) r where r.ended
$$;

do $$
declare
  f text;
begin
  foreach f in array array['start_import(uuid, uuid)', 'claim_import(uuid, int, int)', 'fail_import(uuid, text, boolean, int, int)', 'expire_imports()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
