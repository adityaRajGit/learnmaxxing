-- Creates a set with all its questions, or nothing at all (docs/specs/features/09-csv-import.md).
-- Runs with the caller's rights: hosts can only create their own private sets through RLS.
-- p_questions: [{ text, options, correctIndex, explanation }] in order.
create function public.import_csv_set(p_topic_id uuid, p_owner_id uuid, p_name text, p_general boolean, p_questions jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_set_id uuid;
begin
  insert into public.question_sets (topic_id, owner_id, name, is_general, origin)
  values (p_topic_id, p_owner_id, p_name, p_general, 'csv')
  returning id into v_set_id;

  insert into public.questions (set_id, position, text, options, correct_index, explanation, status)
  select v_set_id, e.ord - 1, e.q ->> 'text',
    array(select o.value from jsonb_array_elements_text(e.q -> 'options') with ordinality o(value, n) order by o.n),
    (e.q ->> 'correctIndex')::smallint, e.q ->> 'explanation', 'published'
  from jsonb_array_elements(p_questions) with ordinality e(q, ord);

  return v_set_id;
end $$;
revoke execute on function public.import_csv_set(uuid, uuid, text, boolean, jsonb) from public, anon;
grant execute on function public.import_csv_set(uuid, uuid, text, boolean, jsonb) to authenticated, service_role;
