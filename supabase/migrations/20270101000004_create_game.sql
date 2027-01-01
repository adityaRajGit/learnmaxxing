-- Creates a game in the lobby with its host as the first player (docs/specs/features/11-create-game.md).
-- Service role only. A taken code fails on the games_code_key constraint; the caller retries with another.
create function public.create_game(p_code text, p_host_id uuid, p_topic_id uuid, p_nickname text, p_avatar text) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_game_id uuid;
  v_set_ids uuid[];
  v_pool int;
begin
  if not exists (select 1 from public.topics t where t.id = p_topic_id and (t.owner_id is null or t.owner_id = p_host_id)) then
    raise exception 'topic_not_found';
  end if;

  -- The inner join leaves out sets with nothing published.
  select array_agg(distinct s.id), count(*) into v_set_ids, v_pool
  from public.question_sets s
  join public.questions q on q.set_id = s.id and q.status = 'published'
  where s.topic_id = p_topic_id and (s.is_general or s.owner_id = p_host_id);
  if v_pool = 0 then
    raise exception 'no_playable_questions';
  end if;

  insert into public.games (code, host_id, topic_id, set_ids, question_count)
  values (p_code, p_host_id, p_topic_id, v_set_ids, least(10, v_pool))
  returning id into v_game_id;
  insert into public.game_players (game_id, user_id, nickname, avatar)
  values (v_game_id, p_host_id, p_nickname, p_avatar);
  return v_game_id;
end $$;
revoke execute on function public.create_game(text, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_game(text, uuid, uuid, text, text) to service_role;
