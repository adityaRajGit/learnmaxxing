-- Starting, advancing and ending a game (docs/specs/features/18-start-and-advance.md). Service role only.
-- Every function locks the game row first, so calls take turns. clock_timestamp() is the time after that wait; now() would be before it.

create function public.start_game(p_game_id uuid, p_caller uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game public.games := public.lock_lobby(p_game_id);
  v_count int;
begin
  if v_game.host_id is distinct from p_caller then
    raise exception 'not_host';
  end if;

  -- Copies, so later edits to the sets don't reach this game.
  insert into public.game_questions (game_id, index, text, options, correct_index, explanation, source_question_id)
  select p_game_id, row_number() over () - 1, r.text, r.options, r.correct_index, r.explanation, r.id
  from (
    select q.* from public.questions q
    join public.usable_sets(p_caller, v_game.topic_id) s on s.id = q.set_id
    where q.set_id = any (v_game.set_ids) and q.status = 'published'
    order by random() limit v_game.question_count
  ) r;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'no_playable_questions';
  end if;

  update public.games set status = 'starting', question_count = v_count, current_index = null, started_at = clock_timestamp(),
    phase_started_at = clock_timestamp(), phase_deadline = clock_timestamp() + interval '3 seconds', last_activity_at = clock_timestamp()
  where id = p_game_id;
end $$;

-- Moves on from the phase the caller saw. Returns whether this call did it.
-- p_early skips the deadline, for when everyone has answered.
create function public.move_phase(p_game_id uuid, p_status text, p_index int, p_early boolean default false) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_game public.games;
  v_now timestamptz;
  v_status text;
  v_index int;
  v_seconds int;
begin
  select * into v_game from public.games where id = p_game_id for update;
  v_now := clock_timestamp();
  if not found or v_game.status not in ('starting', 'question', 'reveal')
    or v_game.status <> p_status or v_game.current_index is distinct from p_index then
    return false;
  end if;
  -- The grace lets answers sent just before 0 arrive.
  if not p_early and v_game.phase_deadline + (case v_game.status when 'question' then interval '500 milliseconds' else interval '0' end) > v_now then
    return false;
  end if;

  if v_game.status = 'question' then
    v_status := 'reveal';
    v_index := v_game.current_index;
    select case when q.explanation ~ '\S' then 8 else 5 end into v_seconds
    from public.game_questions q where q.game_id = p_game_id and q.index = v_index;
    v_seconds := coalesce(v_seconds, 5);
  elsif v_game.status = 'reveal' and v_game.current_index >= v_game.question_count - 1 then
    v_status := 'finished';
    v_index := v_game.current_index;
  else
    v_status := 'question';
    v_index := coalesce(v_game.current_index + 1, 0);
    v_seconds := v_game.time_per_question_sec;
  end if;

  update public.games set status = v_status, current_index = v_index, phase_started_at = v_now, last_activity_at = v_now,
    phase_deadline = v_now + make_interval(secs => v_seconds), -- null when finished
    finished_at = case when v_status = 'finished' then v_now end
  where id = p_game_id;
  return true;
end $$;

create function public.advance_game(p_game_id uuid, p_caller uuid, p_status text, p_index int) returns boolean
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.game_players where game_id = p_game_id and user_id = p_caller) then
    raise exception 'not_a_player';
  end if;
  return public.move_phase(p_game_id, p_status, p_index);
end $$;

-- Ends a game in any phase. Returns false if it was already finished.
create function public.end_game(p_game_id uuid, p_caller uuid) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_game public.games;
begin
  select * into v_game from public.games where id = p_game_id for update;
  if not found then
    raise exception 'game_not_found';
  end if;
  if v_game.host_id is distinct from p_caller then
    raise exception 'not_host';
  end if;
  if v_game.status = 'finished' then
    return false;
  end if;
  update public.games set status = 'finished', phase_deadline = null, phase_started_at = clock_timestamp(),
    finished_at = clock_timestamp(), last_activity_at = clock_timestamp()
  where id = p_game_id;
  return true;
end $$;

-- A started game with no phase change for an hour. Lobbies stay open.
create function public.is_abandoned(p_status text, p_last_activity_at timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select p_status in ('starting', 'question', 'reveal') and p_last_activity_at < now() - interval '60 minutes'
$$;

create function public.close_abandoned_game(p_code text) returns void
language sql set search_path = '' as $$
  update public.games set status = 'finished', phase_deadline = null, finished_at = last_activity_at
  where code = p_code and public.is_abandoned(status, last_activity_at)
$$;

revoke execute on function public.start_game(uuid, uuid), public.move_phase(uuid, text, int, boolean), public.advance_game(uuid, uuid, text, int),
  public.end_game(uuid, uuid), public.is_abandoned(text, timestamptz), public.close_abandoned_game(text) from public, anon, authenticated;
grant execute on function public.start_game(uuid, uuid), public.move_phase(uuid, text, int, boolean), public.advance_game(uuid, uuid, text, int),
  public.end_game(uuid, uuid), public.is_abandoned(text, timestamptz), public.close_abandoned_game(text) to service_role;

-- Everything the server needs to describe a game, read at one moment (docs/specs/features/14-game-state.md, 16-lobby-api.md, 18-start-and-advance.md).
-- Contains the correct answer: service role only. lib/game/state.ts decides what players may see.
create or replace function public.game_data(p_code text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'server_now', now(),
    'code', g.code,
    'host_id', g.host_id,
    'status', g.status,
    'abandoned', public.is_abandoned(g.status, g.last_activity_at),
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
