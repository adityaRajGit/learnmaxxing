-- Lobby settings and players (docs/specs/features/16-lobby-api.md). Service role only.

-- The sets a host can use in a topic, with their question counts.
create function public.usable_sets(p_host_id uuid, p_topic_id uuid)
returns table (id uuid, name text, is_general boolean, published int, drafts int)
language sql stable set search_path = '' as $$
  select s.id, s.name, s.is_general,
    (count(q.id) filter (where q.status = 'published'))::int, (count(q.id) filter (where q.status = 'draft'))::int
  from public.question_sets s left join public.questions q on q.set_id = s.id
  where s.topic_id = p_topic_id and (s.is_general or s.owner_id = p_host_id)
  group by s.id
$$;

-- Locks a game that is still in its lobby, so changes take turns with joins and with Start.
create function public.lock_lobby(p_game_id uuid) returns public.games
language plpgsql set search_path = '' as $$
declare
  v_game public.games;
begin
  select * into v_game from public.games where id = p_game_id for update;
  if not found then
    raise exception 'game_not_found';
  end if;
  if v_game.status <> 'lobby' then
    raise exception 'game_started';
  end if;
  return v_game;
end $$;

-- Changes the settings that aren't null, all together or not at all.
create function public.update_lobby(p_game_id uuid, p_caller uuid, p_topic_id uuid, p_set_ids uuid[], p_question_count int, p_time int) returns void
language plpgsql set search_path = '' as $$
declare
  v_game public.games := public.lock_lobby(p_game_id);
  v_topic_id uuid := coalesce(p_topic_id, v_game.topic_id);
  v_new_topic boolean := v_topic_id is distinct from v_game.topic_id;
  v_set_ids uuid[] := v_game.set_ids;
  v_count int := v_game.question_count;
  v_pool int;
begin
  if v_game.host_id is distinct from p_caller then
    raise exception 'not_host';
  end if;
  if p_topic_id is not null and not exists (
    select 1 from public.topics t where t.id = p_topic_id and (t.owner_id is null or t.owner_id = p_caller)) then
    raise exception 'topic_not_found';
  end if;

  if p_set_ids is not null then
    select array_agg(distinct x) into v_set_ids from unnest(p_set_ids) x;
    if v_set_ids is null then
      raise exception 'no_sets';
    end if;
    if exists (select 1 from unnest(v_set_ids) x where x is null or x not in (select s.id from public.usable_sets(p_caller, v_topic_id) s)) then
      raise exception 'set_not_found';
    end if;
  elsif v_new_topic then
    select coalesce(array_agg(s.id), '{}') into v_set_ids from public.usable_sets(p_caller, v_topic_id) s where s.published > 0;
  end if;

  select coalesce(sum(s.published), 0) into v_pool from public.usable_sets(p_caller, v_topic_id) s where s.id = any (v_set_ids);
  if v_pool = 0 and (v_new_topic or p_set_ids is not null or p_question_count is not null) then
    raise exception 'no_playable_questions';
  end if;
  if p_question_count is not null then
    if p_question_count not between 1 and v_pool then
      raise exception 'bad_question_count' using detail = v_pool::text;
    end if;
    v_count := p_question_count;
  elsif v_new_topic then
    v_count := least(10, v_pool);
  elsif p_set_ids is not null then
    v_count := least(v_count, v_pool);
  end if;

  update public.games set topic_id = v_topic_id, set_ids = v_set_ids, question_count = v_count,
    time_per_question_sec = coalesce(p_time, time_per_question_sec), last_activity_at = now()
  where id = p_game_id;
end $$;

-- Changes the caller's own nickname, avatar or both.
create function public.update_player(p_game_id uuid, p_caller uuid, p_nickname text, p_avatar text) returns void
language plpgsql set search_path = '' as $$
begin
  perform public.lock_lobby(p_game_id);
  update public.game_players set nickname = coalesce(p_nickname, nickname), avatar = coalesce(p_avatar, avatar)
  where game_id = p_game_id and user_id = p_caller;
  if not found then
    raise exception 'not_a_player';
  end if;
  update public.games set last_activity_at = now() where id = p_game_id;
end $$;

-- A player leaves, or the host removes them.
create function public.remove_player(p_game_id uuid, p_caller uuid, p_player_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game public.games := public.lock_lobby(p_game_id);
  v_user_id uuid;
begin
  if v_game.host_id is distinct from p_caller
    and not exists (select 1 from public.game_players where game_id = p_game_id and user_id = p_caller) then
    raise exception 'not_a_player';
  end if;
  select user_id into v_user_id from public.game_players where game_id = p_game_id and id = p_player_id;
  if not found then
    raise exception 'player_not_found';
  end if;
  if v_user_id = v_game.host_id then
    raise exception 'host_stays';
  end if;
  if v_game.host_id is distinct from p_caller and v_user_id is distinct from p_caller then
    raise exception 'not_host';
  end if;
  delete from public.game_players where id = p_player_id;
  update public.games set last_activity_at = now() where id = p_game_id;
end $$;

revoke execute on function public.usable_sets(uuid, uuid), public.lock_lobby(uuid), public.update_lobby(uuid, uuid, uuid, uuid[], int, int),
  public.update_player(uuid, uuid, text, text), public.remove_player(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.usable_sets(uuid, uuid), public.lock_lobby(uuid), public.update_lobby(uuid, uuid, uuid, uuid[], int, int),
  public.update_player(uuid, uuid, text, text), public.remove_player(uuid, uuid, uuid) to service_role;

-- Everything the server needs to describe a game, read at one moment (docs/specs/features/14-game-state.md, 16-lobby-api.md).
-- Contains the correct answer: service role only. lib/game/state.ts decides what players may see.
create or replace function public.game_data(p_code text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'server_now', now(),
    'code', g.code,
    'host_id', g.host_id,
    'status', g.status,
    'question_count', g.question_count,
    'time_per_question_sec', g.time_per_question_sec,
    'current_index', g.current_index,
    'phase_deadline', g.phase_deadline,
    'topic', (select jsonb_build_object('id', t.id, 'name', t.name, 'icon', t.icon) from public.topics t where t.id = g.topic_id),
    -- Lobby only: every set the host could tick, and the topics they could pick. Only the host may see unticked ones.
    'sets', case when g.status = 'lobby' then (
      select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'published', s.published, 'drafts', s.drafts,
        'ticked', s.id = any (g.set_ids)) order by s.is_general desc, s.name, s.id), '[]')
      from public.usable_sets(g.host_id, g.topic_id) s) else '[]' end,
    'topics', case when g.status = 'lobby' then (
      select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'icon', t.icon) order by t.name, t.id), '[]')
      from public.topics t
      where (t.owner_id is null or t.owner_id = g.host_id)
        and exists (select 1 from public.usable_sets(g.host_id, t.id) s where s.published > 0)) else '[]' end,
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'user_id', p.user_id, 'nickname', p.nickname, 'avatar', p.avatar,
        'joined_at_index', p.joined_at_index, 'score', p.score, 'correct_count', p.correct_count, 'total_response_ms', p.total_response_ms)
        order by p.joined_at, p.id), '[]')
      from public.game_players p where p.game_id = g.id),
    'question', (
      select jsonb_build_object('index', q.index, 'text', q.text, 'options', q.options, 'correct_index', q.correct_index, 'explanation', q.explanation)
      from public.game_questions q where q.game_id = g.id and q.index = g.current_index),
    'answers', (
      select coalesce(jsonb_agg(jsonb_build_object('player_id', a.player_id, 'choice_index', a.choice_index, 'is_correct', a.is_correct,
        'points', a.points, 'response_ms', a.response_ms) order by a.answered_at, a.id), '[]')
      from public.answers a where a.game_id = g.id and a.question_index = g.current_index)
  )
  from public.games g where g.code = p_code
$$;
