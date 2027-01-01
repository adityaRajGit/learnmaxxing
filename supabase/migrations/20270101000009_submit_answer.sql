-- Stores and scores an answer (docs/specs/features/19-answers-and-scoring.md). Service role only.
-- Returns the locked choice, the caller's player id, whether this call stored it, and whether it ended the question.
create function public.submit_answer(p_game_id uuid, p_caller uuid, p_index int, p_choice int)
returns table (choice_index int, player_id uuid, is_new boolean, ended boolean)
language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare
  v_arrived timestamptz := clock_timestamp(); -- before waiting for the lock, so a queue costs nobody points
  v_game public.games;
  v_player public.game_players;
  v_choice int;
  v_correct boolean;
  v_limit_ms int;
  v_ms int;
  v_points int;
begin
  select * into v_game from public.games g where g.id = p_game_id for update;
  select * into v_player from public.game_players p where p.game_id = p_game_id and p.user_id = p_caller;
  if not found then
    raise exception 'not_a_player';
  end if;

  select a.choice_index into v_choice from public.answers a where a.player_id = v_player.id and a.question_index = p_index;
  if found then
    return query select v_choice, v_player.id, false, false;
    return;
  end if;

  if v_game.status <> 'question' or v_game.current_index is distinct from p_index or p_index < v_player.joined_at_index
    or v_arrived > v_game.phase_deadline + interval '500 milliseconds' then
    raise exception 'times_up';
  end if;

  v_limit_ms := v_game.time_per_question_sec * 1000;
  v_ms := least(v_limit_ms, greatest(0, round(extract(epoch from v_arrived - v_game.phase_started_at) * 1000)));
  select q.correct_index = p_choice into strict v_correct from public.game_questions q where q.game_id = p_game_id and q.index = p_index;
  v_points := case when v_correct then round(1000 * (1 - v_ms::numeric / v_limit_ms / 2)) else 0 end;

  insert into public.answers (game_id, player_id, question_index, choice_index, is_correct, response_ms, points)
  values (p_game_id, v_player.id, p_index, p_choice, v_correct, v_ms, v_points);
  if v_correct then
    update public.game_players p set score = p.score + v_points, correct_count = p.correct_count + 1, total_response_ms = p.total_response_ms + v_ms
    where p.id = v_player.id;
  end if;

  return query select p_choice, v_player.id, true,
    case when exists (
      select 1 from public.game_players p where p.game_id = p_game_id
        and not exists (select 1 from public.answers a where a.player_id = p.id and a.question_index = p_index))
    then false else public.move_phase(p_game_id, 'question', p_index, true) end;
end $$;
revoke execute on function public.submit_answer(uuid, uuid, int, int) from public, anon, authenticated;
grant execute on function public.submit_answer(uuid, uuid, int, int) to service_role;
