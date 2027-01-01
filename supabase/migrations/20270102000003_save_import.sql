-- Saving the questions of an AI import (docs/specs/features/30-generate-questions.md). Service role only.

-- Adds the questions to the run's set as drafts and ends the run, all at once.
-- p_questions: [{ text, options, correctIndex, explanation, sourceQuote }] in order.
-- Returns 'saved', 'set_deleted' if the host deleted the set meanwhile, or 'not_running' if the run was already ended.
create function public.save_import(p_id uuid, p_questions jsonb, p_input_tokens int, p_output_tokens int) returns text
language plpgsql set search_path = '' as $$
declare
  v_set_id uuid;
  v_first int;
begin
  -- The set before the run, like everywhere else, so this can't deadlock with deleting the set.
  select s.id into v_set_id from public.question_sets s join public.documents d on d.set_id = s.id where d.id = p_id for update of s;
  perform 1 from public.documents where id = p_id and status = 'generating' for update;
  if not found then
    return 'not_running';
  end if;
  if v_set_id is null then
    return 'set_deleted';
  end if;

  select coalesce(max(position) + 1, 0) into v_first from public.questions where set_id = v_set_id;
  insert into public.questions (set_id, position, text, options, correct_index, explanation, source_quote, status)
  select v_set_id, v_first + e.ord - 1, e.q ->> 'text',
    array(select o.value from jsonb_array_elements_text(e.q -> 'options') with ordinality o(value, n) order by o.n),
    (e.q ->> 'correctIndex')::smallint, e.q ->> 'explanation', e.q ->> 'sourceQuote', 'draft'
  from jsonb_array_elements(p_questions) with ordinality e(q, ord);

  update public.documents set status = 'done', generated_count = jsonb_array_length(p_questions),
    input_tokens = p_input_tokens, output_tokens = p_output_tokens
  where id = p_id;
  return 'saved';
end $$;

-- Changed: a run that Claude answered costs money even when the host gets the import back, for example because the
-- answer was too long. Such runs now count toward the day's limit too, so repeating them can't run up the bill.
create or replace function public.claim_import(p_id uuid, p_per_user int, p_per_day int) returns void
language plpgsql set search_path = '' as $$
declare
  v_owner_id uuid;
  v_today timestamptz := date_trunc('day', clock_timestamp(), 'UTC');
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
  if (select count(*) from public.documents
      where quota_counted_at >= v_today or (quota_refunded_at >= v_today and output_tokens > 0)) >= p_per_day then
    raise exception 'day_limit';
  end if;
  update public.documents set quota_counted_at = clock_timestamp() where id = p_id;
end $$;

revoke execute on function public.save_import(uuid, jsonb, int, int) from public, anon, authenticated;
grant execute on function public.save_import(uuid, jsonb, int, int) to service_role;
