begin;
select plan(38);
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) select pg_temp.id(n), 'pgtap' || n || '@test.dev' from generate_series(1, 3) n; -- 1 host, 2 player, 3 outsider
insert into public.topics (id, name, icon, owner_id) values (pg_temp.id(101), 'Pgtap', 'atom', pg_temp.id(1));
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  (pg_temp.id(201), pg_temp.id(101), pg_temp.id(1), 'Big', false, 'manual'), (pg_temp.id(202), pg_temp.id(101), pg_temp.id(1), 'Unticked', false, 'manual');
insert into public.questions (set_id, position, text, options, correct_index, status)
select pg_temp.id(s), i, st || s || ' ' || i, array['a','b','c','d'], 1, st
from (values (201, 100, 'published'), (201, 5, 'draft'), (202, 5, 'published')) v(s, n, st), generate_series(1, n) i;
insert into public.games (id, code, host_id, topic_id, set_ids, question_count, time_per_question_sec)
select pg_temp.id(300 + n), 'K7Q2P' || n, pg_temp.id(1), pg_temp.id(101), array[pg_temp.id(201)], 10, 20 from generate_series(2, 5) n;
insert into public.game_players (game_id, user_id, nickname, avatar) select g.id, pg_temp.id(u), 'P' || u, '1-1-1' from public.games g, generate_series(1, 2) u where g.code like 'K7Q2P_';
create function pg_temp.go(s text, i int, u int default 2) returns boolean language sql as $$select public.advance_game(pg_temp.id(302), pg_temp.id(u), s, i)$$;
create function pg_temp.due(ms int) returns void language sql as
  $$update public.games set phase_deadline = clock_timestamp() - make_interval(secs => ms / 1000.0) where id = pg_temp.id(302)$$;
create function pg_temp.g() returns text language sql as
  $$select concat_ws(' ', status, current_index, round(extract(epoch from phase_deadline - phase_started_at))) from public.games where id = pg_temp.id(302)$$;

select throws_ok($$select public.start_game(pg_temp.id(302), pg_temp.id(2))$$, 'P0001', 'not_host', 'only the host starts');
select lives_ok($$select public.start_game(pg_temp.id(302), pg_temp.id(1))$$, 'start');
select is(pg_temp.g(), 'starting 3', 'starting lasts 3 seconds');
select results_eq($$select index from public.game_questions where game_id = pg_temp.id(302) order by index$$, 'select generate_series(0, 9)', 'ten questions in order');
select is((select count(distinct source_question_id)::int from public.game_questions where game_id = pg_temp.id(302) and text like 'published201%'), 10, 'all different, published and from the ticked set');
select throws_ok($$select public.start_game(pg_temp.id(302), pg_temp.id(1))$$, 'P0001', 'game_started', 'only once');
select public.start_game(pg_temp.id(303), pg_temp.id(1));
select isnt((select array_agg(source_question_id order by index) from public.game_questions where game_id = pg_temp.id(302)),
  (select array_agg(source_question_id order by index) from public.game_questions where game_id = pg_temp.id(303)), 'another game gets other questions');

select is(pg_temp.go('starting', null), false, 'too early');
select is(pg_temp.g(), 'starting 3', 'nothing changed');
select throws_ok($$select pg_temp.go('starting', null, 3)$$, 'P0001', 'not_a_player', 'outsiders can''t advance');
select pg_temp.due(0);
select is(pg_temp.go('question', 0), false, 'not the phase the caller saw');
select is(pg_temp.go('starting', null), true, 'starting to question');
select is(pg_temp.g(), 'question 0 20', 'the first question, for the chosen time');
select is(pg_temp.go('starting', null), false, 'the same call again does nothing');
select pg_temp.due(300);
select is(pg_temp.go('question', 0), false, 'a question has 500 ms of grace');
select pg_temp.due(501);
select is(pg_temp.go('question', 1), false, 'not another question');
select is(pg_temp.go('question', 0), true, 'question to reveal');
select is(pg_temp.g(), 'reveal 0 5', '5 seconds without an explanation');
select pg_temp.due(0);
select is(pg_temp.go('reveal', 0), true, 'reveal to the next question, without grace');
select is(pg_temp.g(), 'question 1 20', 'the second question');
update public.game_questions set explanation = 'Because' where game_id = pg_temp.id(302) and index = 1;
select is(public.move_phase(pg_temp.id(302), 'question', 1, true), true, 'early, when everyone has answered');
select is(pg_temp.g(), 'reveal 1 8', '8 seconds with an explanation');
update public.games set current_index = 9 where id = pg_temp.id(302);
select pg_temp.due(0);
select is(pg_temp.go('reveal', 9), true, 'the last reveal');
select is(pg_temp.g(), 'finished 9', 'finishes the game, with no deadline');
select ok((select finished_at is not null from public.games where id = pg_temp.id(302)), 'with the time it finished');
select is(pg_temp.go('finished', 9), false, 'finished is the end');

select throws_ok($$select public.end_game(pg_temp.id(303), pg_temp.id(2))$$, 'P0001', 'not_host', 'only the host ends');
select is(public.end_game(pg_temp.id(303), pg_temp.id(1)), true, 'the host ends a running game');
select is(public.end_game(pg_temp.id(303), pg_temp.id(1)), false, 'ending twice is fine');

update public.games set last_activity_at = now() - interval '61 minutes' where id in (pg_temp.id(304), pg_temp.id(305));
update public.games set status = 'question', current_index = 2 where id = pg_temp.id(304);
select is(public.game_data('K7Q2P4') ->> 'abandoned', 'true', 'an idle game is abandoned');
select is(public.game_data('K7Q2P5') ->> 'abandoned', 'false', 'an idle lobby is not');
select public.close_abandoned_game('K7Q2P4'), public.close_abandoned_game('K7Q2P5');
select is((select status from public.games where id = pg_temp.id(304)), 'finished', 'the idle game is finished');
select is((select status from public.games where id = pg_temp.id(305)), 'lobby', 'the lobby is still open');

update public.questions set text = 'Edited' where set_id = pg_temp.id(201);
delete from public.question_sets where id = pg_temp.id(201);
select is((select count(*)::int from public.game_questions where game_id = pg_temp.id(302) and text like 'published201%'), 10, 'a started game keeps its questions');
select throws_ok($$select public.start_game(pg_temp.id(305), pg_temp.id(1))$$, 'P0001', 'no_playable_questions', 'no questions left');
select is((select status from public.games where id = pg_temp.id(305)), 'lobby', 'so the game stays in the lobby');
update public.games set set_ids = array[pg_temp.id(202)] where id = pg_temp.id(305);
select public.start_game(pg_temp.id(305), pg_temp.id(1));
select is((select question_count from public.games where id = pg_temp.id(305)), 5, 'the count goes down to the questions there are');
select ok(not exists (select 1 from unnest(array['start_game', 'move_phase', 'advance_game', 'end_game', 'is_abandoned', 'close_abandoned_game']) f
  join pg_proc p on p.proname = f and p.pronamespace = 'public'::regnamespace
  where has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')), 'browsers cannot call them');
select * from finish();
rollback;
