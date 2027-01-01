-- Changes to many questions at once (docs/specs/features/06-questions-api.md).
-- Both run with the caller's rights: a host reaches only their own sets through RLS.

-- p_ids must be exactly the set's questions. Returns false, and changes nothing, if the list is out of date.
create function public.reorder_questions(p_set_id uuid, p_ids uuid[]) returns boolean
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.question_sets where id = p_set_id for update;
  if not found or (select array_agg(q.id order by q.id) from public.questions q where q.set_id = p_set_id)
    is distinct from (select array_agg(i order by i) from unnest(p_ids) i) then
    return false;
  end if;
  update public.questions q set position = o.ord - 1
  from unnest(p_ids) with ordinality o(id, ord)
  where q.id = o.id and q.position <> o.ord - 1;
  return true;
end $$;

-- p_ids null means every question in the set. Returns how many changed.
create function public.set_questions_status(p_set_id uuid, p_ids uuid[], p_status text) returns int
language sql set search_path = '' as $$
  with changed as (
    update public.questions set status = p_status
    where set_id = p_set_id and (p_ids is null or id = any (p_ids)) and status <> p_status
    returning 1
  )
  select count(*)::int from changed
$$;

revoke execute on function public.reorder_questions(uuid, uuid[]), public.set_questions_status(uuid, uuid[], text) from public, anon;
grant execute on function public.reorder_questions(uuid, uuid[]), public.set_questions_status(uuid, uuid[], text) to authenticated, service_role;
