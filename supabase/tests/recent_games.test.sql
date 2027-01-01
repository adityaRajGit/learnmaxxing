begin;
select plan(9);
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) select pg_temp.id(n), 'pgtap' || n || '@test.dev' from generate_series(1, 3) n;
insert into public.topics (id, name, icon, owner_id) values (pg_temp.id(101), 'Pgtap', 'atom', pg_temp.id(1));
-- 1: finished. 2: finished, a tie. 3: nobody scored. 4: lobby. 5: playing. 6: abandoned. 7: someone else's.
insert into public.games (id, code, host_id, topic_id, question_count, status, last_activity_at)
  select pg_temp.id(300 + n::int), 'AAAAA' || (n + 1), pg_temp.id(1), pg_temp.id(101), 3, s, now() - make_interval(mins => case n when 6 then 90 else n::int end)
  from unnest(array['finished', 'finished', 'finished', 'lobby', 'question', 'question', 'finished']) with ordinality x(s, n);
insert into public.game_players (game_id, user_id, nickname, avatar, score, total_response_ms) values
  (pg_temp.id(301), pg_temp.id(1), 'Hana', '1-1-1', 900, 500), (pg_temp.id(301), pg_temp.id(2), 'Ben', '2-2-2', 900, 400),
  (pg_temp.id(302), pg_temp.id(1), 'Hana', '1-1-1', 900, 400), (pg_temp.id(302), pg_temp.id(2), 'Ben', '2-2-2', 900, 400), (pg_temp.id(302), pg_temp.id(3), 'Cat', '3-3-3', 100, 1),
  (pg_temp.id(303), pg_temp.id(1), 'Hana', '1-1-1', 0, 0), (pg_temp.id(304), pg_temp.id(1), 'Hana', '1-1-1', 0, 0),
  (pg_temp.id(305), pg_temp.id(1), 'Hana', '1-1-1', 700, 1), (pg_temp.id(306), pg_temp.id(1), 'Hana', '1-1-1', 700, 1),
  (pg_temp.id(307), pg_temp.id(3), 'Cat', '3-3-3', 700, 1);
create function pg_temp.w(c text) returns jsonb language sql as $$select jsonb_path_query_array(winners, '$[*].nickname') from public.recent_games(pg_temp.id(1)) where code = c$$;

select results_eq('select code, status from public.recent_games(pg_temp.id(1))', $$values ('AAAAA2', 'finished'), ('AAAAA3', 'finished'), ('AAAAA4', 'finished'),
  ('AAAAA5', 'lobby'), ('AAAAA6', 'question'), ('AAAAA7', 'finished')$$, 'own games, latest first, with abandoned ones finished');
select results_eq('select code from public.recent_games(pg_temp.id(2))', $$values ('AAAAA2'), ('AAAAA3')$$, 'games you joined');
select is(pg_temp.w('AAAAA2'), '["Ben"]', 'the faster one wins on equal score');
select is(jsonb_array_length(pg_temp.w('AAAAA3')), 2, 'a full tie has two winners');
select is(pg_temp.w('AAAAA4'), '[]', 'no winner without points');
select is(pg_temp.w('AAAAA6'), '[]', 'no winner while playing');
delete from public.topics where id = pg_temp.id(101);
select is((select count(*)::int from public.recent_games(pg_temp.id(1)) where topic_name is null), 6, 'games outlive their topic');
insert into public.games (id, code, question_count) select pg_temp.id(400 + n), 'BBBB' || chr(65 + n / 8) || (2 + n % 8), 1 from generate_series(0, 24) n;
insert into public.game_players (game_id, user_id, nickname, avatar) select pg_temp.id(400 + n), pg_temp.id(1), 'Hana', '1-1-1' from generate_series(0, 24) n;
select is((select count(*)::int from public.recent_games(pg_temp.id(1))), 20, '20 at most');
select ok(not has_function_privilege('authenticated', 'public.recent_games(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.recent_games(uuid)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
