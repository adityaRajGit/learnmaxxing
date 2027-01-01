-- The questions of a finished game with the caller's own answers and the group's (docs/specs/features/23-review.md).
-- Contains the correct answers: service role only, and refused until the game is over.
create function public.game_review(p_game_id uuid, p_caller uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_game public.games;
  v_me public.game_players;
begin
  select * into v_game from public.games where id = p_game_id;
  if not found then
    raise exception 'game_not_found';
  end if;
  select * into v_me from public.game_players where game_id = p_game_id and user_id = p_caller;
  if not found then
    raise exception 'not_a_player';
  end if;
  if v_game.status <> 'finished' then
    raise exception 'game_not_finished';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'index', q.index, 'text', q.text, 'options', q.options, 'correct_index', q.correct_index, 'explanation', q.explanation,
      'choice_index', mine.choice_index,
      'result', case when v_me.joined_at_index > q.index then 'joined_later' when mine.id is null then 'no_answer'
        when mine.is_correct then 'right' else 'wrong' end,
      'right', (
        select coalesce(jsonb_agg(a.player_id order by a.response_ms, a.id), '[]')
        from public.answers a where a.game_id = p_game_id and a.question_index = q.index and a.is_correct),
      'could_answer', (select count(*) from public.game_players p where p.game_id = p_game_id and p.joined_at_index <= q.index)
    ) order by q.index), '[]')
    from public.game_questions q
    left join public.answers mine on mine.player_id = v_me.id and mine.question_index = q.index
    where q.game_id = p_game_id and q.index <= v_game.current_index -- only questions that were shown
  );
end $$;
revoke execute on function public.game_review(uuid, uuid) from public, anon, authenticated;
grant execute on function public.game_review(uuid, uuid) to service_role;
