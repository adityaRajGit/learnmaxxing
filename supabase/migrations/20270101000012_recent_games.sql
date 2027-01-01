-- The last 20 games a user hosted or joined, with their winners (docs/specs/features/24-recent-games.md). Service role only.
-- The host always has a player row, so that is enough to find both kinds.
create function public.recent_games(p_user_id uuid)
returns table (code text, status text, played_at timestamptz, topic_name text, topic_icon text, winners jsonb)
language sql stable set search_path = '' as $$
  select g.code, s.status, g.last_activity_at, t.name, t.icon,
    case when s.status = 'finished' then (
      select coalesce(jsonb_agg(jsonb_build_object('nickname', w.nickname, 'avatar', w.avatar) order by w.joined_at, w.id), '[]')
      from (
        select p.*, rank() over (order by p.score desc, p.total_response_ms) as place
        from public.game_players p where p.game_id = g.id
      ) w where w.place = 1 and w.score > 0) else '[]' end
  from public.games g
  join public.game_players me on me.game_id = g.id and me.user_id = p_user_id
  left join public.topics t on t.id = g.topic_id
  cross join lateral (select case when public.is_abandoned(g.status, g.last_activity_at) then 'finished' else g.status end as status) s
  order by g.last_activity_at desc, g.id
  limit 20
$$;
revoke execute on function public.recent_games(uuid) from public, anon, authenticated;
grant execute on function public.recent_games(uuid) to service_role;
