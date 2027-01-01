-- Play again: one open next game per finished game (docs/specs/features/22-final-ranking.md). Service role only.
alter table public.games add column next_game_id uuid references public.games (id) on delete set null;
create index games_next_game_id_idx on public.games (next_game_id);

-- The code of the game that follows, or null if there is none or it is over.
create function public.next_game_code(p_next_game_id uuid) returns text
language sql stable set search_path = '' as $$
  select code from public.games
  where id = p_next_game_id and status <> 'finished' and not public.is_abandoned(status, last_activity_at)
$$;

-- Creates a lobby like this finished game, or returns the one that is already open. Returns its code.
create function public.play_again(p_game_id uuid, p_caller uuid, p_code text) returns text
language plpgsql set search_path = '' as $$
declare
  v_game public.games;
  v_code text;
  v_set_ids uuid[];
  v_pool int;
  v_next_id uuid;
begin
  select * into v_game from public.games where id = p_game_id for update; -- two taps take turns
  if not found then
    raise exception 'game_not_found';
  end if;
  if v_game.host_id is distinct from p_caller then
    raise exception 'not_host';
  end if;
  if v_game.status <> 'finished' then
    raise exception 'game_not_finished';
  end if;

  v_code := public.next_game_code(v_game.next_game_id);
  if v_code is not null then
    return v_code;
  end if;

  select array_agg(s.id), coalesce(sum(s.published), 0) into v_set_ids, v_pool
  from public.usable_sets(p_caller, v_game.topic_id) s where s.id = any (v_game.set_ids);
  if v_pool = 0 then
    raise exception 'no_playable_questions';
  end if;

  insert into public.games (code, host_id, topic_id, set_ids, question_count, time_per_question_sec)
  values (p_code, p_caller, v_game.topic_id, v_set_ids, least(v_game.question_count, v_pool), v_game.time_per_question_sec)
  returning id into v_next_id;
  insert into public.game_players (game_id, user_id, nickname, avatar)
  select v_next_id, p_caller, p.nickname, p.avatar from public.game_players p where p.game_id = p_game_id and p.user_id = p_caller;
  update public.games set next_game_id = v_next_id where id = p_game_id;
  return p_code;
end $$;

revoke execute on function public.next_game_code(uuid), public.play_again(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.next_game_code(uuid), public.play_again(uuid, uuid, text) to service_role;

-- As before, plus next_code.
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
    'next_code', public.next_game_code(g.next_game_id),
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
