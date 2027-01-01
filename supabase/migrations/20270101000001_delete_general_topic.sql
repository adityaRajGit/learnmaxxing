-- Deletes a general topic unless another user has private sets in it (docs/specs/features/04-topics-and-sets-api.md).
-- The row lock makes a concurrent insert into the topic wait, so no set slips in between the check and the delete.
create function public.delete_general_topic(p_topic_id uuid, p_admin_id uuid) returns boolean
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.topics where id = p_topic_id and owner_id is null for update;
  if not found then
    return false;
  end if;
  if exists (
    select 1 from public.question_sets s
    where s.topic_id = p_topic_id and not s.is_general and s.owner_id is distinct from p_admin_id
  ) then
    raise exception 'topic_has_other_users_sets';
  end if;
  delete from public.topics where id = p_topic_id;
  return true;
end $$;
revoke execute on function public.delete_general_topic(uuid, uuid) from public, anon, authenticated;
grant execute on function public.delete_general_topic(uuid, uuid) to service_role;
