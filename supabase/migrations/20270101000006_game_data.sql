-- Everything the server needs to describe a game, read at one moment (docs/specs/features/14-game-state.md).
-- Contains the correct answer: service role only. lib/game/state.ts decides what players may see.
create function public.game_data(p_code text) returns jsonb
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
    'topic', (select jsonb_build_object('name', t.name, 'icon', t.icon) from public.topics t where t.id = g.topic_id),
    'sets', (
      select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'published',
        (select count(*) from public.questions q where q.set_id = s.id and q.status = 'published'))
        order by s.is_general desc, s.name, s.id), '[]')
      from public.question_sets s where s.id = any (g.set_ids)),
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
revoke execute on function public.game_data(text) from public, anon, authenticated;
grant execute on function public.game_data(text) to service_role;
