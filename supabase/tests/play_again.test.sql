begin;
select plan(17);
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) select pg_temp.id(n), 'pgtap' || n || '@test.dev' from generate_series(1, 2) n;
insert into public.topics (id, name, owner_id) values (pg_temp.id(101), 'Pgtap', pg_temp.id(1));
insert into public.question_sets (id, topic_id, owner_id, name, origin) select pg_temp.id(200 + n), pg_temp.id(101), pg_temp.id(1), 'Set ' || n, 'manual' from generate_series(1, 3) n;
insert into public.questions (set_id, position, text, options, correct_index, status)
  select pg_temp.id(200 + s), i, 'Q' || i, array['a','b','c','d'], 0, 'published' from generate_series(1, 3) s, generate_series(1, 3) i;
insert into public.games (id, code, host_id, topic_id, set_ids, question_count, time_per_question_sec, status, current_index)
  values (pg_temp.id(301), 'K7Q2PX', pg_temp.id(1), pg_temp.id(101), array[pg_temp.id(201), pg_temp.id(202)], 5, 45, 'reveal', 4);
insert into public.game_players (game_id, user_id, nickname, avatar, score) values
  (pg_temp.id(301), pg_temp.id(1), 'Hana', '1-2-3', 900), (pg_temp.id(301), pg_temp.id(2), 'Ben', '1-1-1', 800);
create function pg_temp.again(u int, code text) returns text language sql as $$select public.play_again(pg_temp.id(301), pg_temp.id(u), code)$$;

select throws_ok($$select pg_temp.again(1, 'AAAAAA')$$, 'P0001', 'game_not_finished', 'not during a game');
update public.games set status = 'finished' where id = pg_temp.id(301);
select throws_ok($$select pg_temp.again(2, 'AAAAAA')$$, 'P0001', 'not_host', 'host only');
select throws_ok($$select public.play_again(pg_temp.id(999), pg_temp.id(1), 'AAAAAA')$$, 'P0001', 'game_not_found', 'unknown game');
select throws_ok($$select pg_temp.again(1, 'K7Q2PX')$$, '23505', null, 'a taken code fails, so the caller can try another');
select is(public.game_data('K7Q2PX') ->> 'next_code', null, 'no next game yet');

select is(pg_temp.again(1, 'AAAAAA'), 'AAAAAA', 'makes a game with the new code');
select results_eq($$select status, host_id, topic_id, question_count, time_per_question_sec::int, current_index from public.games where code = 'AAAAAA'$$,
  $$values ('lobby', pg_temp.id(1), pg_temp.id(101), 5, 45, null::int)$$, 'a lobby with the same settings');
select set_eq($$select unnest(set_ids) from public.games where code = 'AAAAAA'$$, $$values (pg_temp.id(201)), (pg_temp.id(202))$$, 'and the same sets');
select results_eq($$select p.user_id, p.nickname, p.avatar, p.score from public.game_players p join public.games g on g.id = p.game_id where g.code = 'AAAAAA'$$,
  $$values (pg_temp.id(1), 'Hana', '1-2-3', 0)$$, 'only the host is in it, from zero');
select is(public.game_data('K7Q2PX') ->> 'next_code', 'AAAAAA', 'the old game points to it');
select is(pg_temp.again(1, 'BBBBBB'), 'AAAAAA', 'a second tap gives the same game');
select is((select count(*)::int from public.games where code = 'BBBBBB'), 0, 'and makes no other');

update public.games set status = 'question', last_activity_at = now() - interval '2 hours' where code = 'AAAAAA';
select is(public.game_data('K7Q2PX') ->> 'next_code', null, 'an abandoned next game isn''t offered');
update public.games set status = 'finished' where code = 'AAAAAA';
delete from public.question_sets where id = pg_temp.id(202);
select is(pg_temp.again(1, 'CCCCCC'), 'CCCCCC', 'after the next game is over, another one can be made');
select results_eq($$select set_ids, question_count from public.games where code = 'CCCCCC'$$, $$values (array[pg_temp.id(201)], 3)$$, 'without deleted sets, and with fewer questions');

update public.games set status = 'finished' where code = 'CCCCCC';
delete from public.topics where id = pg_temp.id(101);
select throws_ok($$select pg_temp.again(1, 'DDDDDD')$$, 'P0001', 'no_playable_questions', 'refused when nothing is left to play');
select ok(not has_function_privilege('authenticated', 'public.play_again(uuid, uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.play_again(uuid, uuid, text)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
