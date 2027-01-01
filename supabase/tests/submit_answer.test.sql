begin;
select plan(25);
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) select pg_temp.id(n), 'pgtap' || n || '@test.dev' from generate_series(1, 4) n;
insert into public.games (id, code, host_id, question_count, time_per_question_sec) values (pg_temp.id(301), 'K7Q2PX', pg_temp.id(1), 3, 20);
insert into public.game_players (id, game_id, user_id, nickname, avatar) select pg_temp.id(400 + n), pg_temp.id(301), pg_temp.id(n), 'P' || n, '1-1-1' from generate_series(1, 3) n;
insert into public.game_questions (game_id, index, text, options, correct_index) select pg_temp.id(301), i, 'Q' || i, array['a','b','c','d'], 2 from generate_series(0, 2) i;
-- Question i, started `ms` ago. The clock keeps running, so times are checked to within 200 ms (5 points).
create function pg_temp.q(i int, ms int) returns void language sql as $$update public.games set status = 'question', current_index = i,
  phase_started_at = clock_timestamp() - make_interval(secs => ms / 1000.0), phase_deadline = clock_timestamp() + make_interval(secs => 20 - ms / 1000.0) where id = pg_temp.id(301)$$;
create function pg_temp.a(u int, i int, c int) returns text language sql as
  $$select concat_ws(' ', choice_index, is_new, ended) from public.submit_answer(pg_temp.id(301), pg_temp.id(u), i, c)$$;
create function pg_temp.near(u int, i int, want int) returns boolean language sql as
  $$select points between want - 5 and want from public.answers where player_id = pg_temp.id(400 + u) and question_index = i$$;

select throws_ok('select pg_temp.a(1, 0, 2)', 'P0001', 'times_up', 'not in the lobby');
select pg_temp.q(0, 0);
select throws_ok('select pg_temp.a(4, 0, 2)', 'P0001', 'not_a_player', 'outsiders can''t answer');
select is(pg_temp.a(1, 0, 2), '2 t f', 'a correct answer is stored');
select ok(pg_temp.near(1, 0, 1000), 'about 1000 points at once');
select is(pg_temp.a(1, 0, 3), '2 f f', 'a second answer returns the first choice');
select is((select count(*)::int from public.answers where player_id = pg_temp.id(401)), 1, 'stored once');
select is((select score from public.game_players where id = pg_temp.id(401)), (select points from public.answers where player_id = pg_temp.id(401)), 'scored once');
select pg_temp.q(0, 10000);
select is(pg_temp.a(2, 0, 1), '1 t f', 'a wrong answer is stored');
select results_eq($$select score, correct_count, total_response_ms from public.game_players where id = pg_temp.id(402)$$, 'values (0, 0, 0)', 'and scores nothing');
select throws_ok('select pg_temp.a(3, 1, 2)', 'P0001', 'times_up', 'not a future question');
select is(pg_temp.a(3, 0, 2), '2 t t', 'the last answer ends the question');
select ok(pg_temp.near(3, 0, 750), 'about 750 points halfway');
select results_eq($$select status, current_index from public.games where id = pg_temp.id(301)$$, $$values ('reveal', 0)$$, 'the reveal began early');
select is(pg_temp.a(1, 0, 0), '2 f f', 'a retry after the reveal still gets the locked choice');

select pg_temp.q(1, 20400);
select is(pg_temp.a(1, 1, 2), '2 t f', 'accepted within the grace');
select is((select points from public.answers where player_id = pg_temp.id(401) and question_index = 1), 500, '500 points at the deadline, never less');
select is((select response_ms from public.answers where player_id = pg_temp.id(401) and question_index = 1), 20000, 'response time stops at the limit');
select results_eq($$select correct_count, total_response_ms >= 20000 from public.game_players where id = pg_temp.id(401)$$, 'values (2, true)', 'totals add up');
select pg_temp.q(1, 20501);
select throws_ok('select pg_temp.a(2, 1, 2)', 'P0001', 'times_up', 'refused after the grace');
select pg_temp.q(1, 1000);
update public.game_players set joined_at_index = 2 where id = pg_temp.id(403);
select throws_ok('select pg_temp.a(3, 1, 2)', 'P0001', 'times_up', 'not before the question they joined at');
select pg_temp.q(2, 1000);
select is(pg_temp.a(1, 2, 0), '0 t f', 'first of three');
select is(pg_temp.a(2, 2, 0), '0 t f', 'a player who hasn''t answered keeps the question open');
insert into public.game_players (id, game_id, user_id, nickname, avatar, joined_at_index) values (pg_temp.id(404), pg_temp.id(301), pg_temp.id(4), 'Late', '1-1-1', 2);
select is(pg_temp.a(3, 2, 0), '0 t f', 'also one who joined just now');
select is(pg_temp.a(4, 2, 2), '2 t t', 'until they answer too');
select ok(not has_function_privilege('authenticated', 'public.submit_answer(uuid, uuid, int, int)', 'execute')
  and not has_function_privilege('anon', 'public.submit_answer(uuid, uuid, int, int)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
