-- Adds a player to a game, or returns the one this user already has (docs/specs/features/12-join-api.md).
-- Service role only. Locking the game row makes joins take turns with each other and with phase changes.
create function public.join_game(p_game_id uuid, p_user_id uuid, p_nickname text, p_avatar text) returns setof public.game_players
language plpgsql set search_path = '' as $$
declare
  v_game public.games;
begin
  select * into v_game from public.games where id = p_game_id for update;
  if not found then
    raise exception 'game_not_found';
  end if;

  return query select * from public.game_players where game_id = p_game_id and user_id = p_user_id;
  if found then
    return;
  end if;

  if v_game.status = 'finished' or (v_game.status = 'reveal' and v_game.current_index >= v_game.question_count - 1) then
    raise exception 'game_finishing';
  end if;
  if (select count(*) from public.game_players where game_id = p_game_id) >= 50 then
    raise exception 'game_full';
  end if;

  return query
  insert into public.game_players (game_id, user_id, nickname, avatar, joined_at_index)
  values (p_game_id, p_user_id, p_nickname, p_avatar,
    case v_game.status when 'question' then v_game.current_index when 'reveal' then v_game.current_index + 1 else 0 end)
  returning *;
end $$;
revoke execute on function public.join_game(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.join_game(uuid, uuid, text, text) to service_role;
