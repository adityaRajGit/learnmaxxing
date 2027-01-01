begin;
select plan(33);
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) select pg_temp.id(n), 'pgtap' || n || '@test.dev' from generate_series(1, 4) n; -- 1 host, 2 and 3 players, 4 someone else
insert into public.topics (id, name, icon, owner_id) values
  (pg_temp.id(101), 'Pgtap A', 'atom', pg_temp.id(1)), (pg_temp.id(102), 'Pgtap B', 'atom', pg_temp.id(1)),
  (pg_temp.id(103), 'Pgtap empty', 'atom', pg_temp.id(1)), (pg_temp.id(104), 'Pgtap other', 'atom', pg_temp.id(4));
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  (pg_temp.id(201), pg_temp.id(101), pg_temp.id(1), 'Three', false, 'manual'), (pg_temp.id(202), pg_temp.id(101), pg_temp.id(1), 'Four', false, 'manual'),
  (pg_temp.id(203), pg_temp.id(101), pg_temp.id(1), 'Drafts', false, 'manual'), (pg_temp.id(204), pg_temp.id(102), pg_temp.id(1), 'Twelve', false, 'manual'),
  (pg_temp.id(205), pg_temp.id(104), pg_temp.id(4), 'Not yours', false, 'manual');
insert into public.questions (set_id, position, text, options, correct_index, status)
select pg_temp.id(s), i, 'Q' || i, array['a','b','c','d'], 0, st
from (values (201, 3, 'published'), (202, 4, 'published'), (203, 2, 'draft'), (204, 12, 'published'), (205, 5, 'published')) v(s, n, st), generate_series(1, n) i;
insert into public.games (id, code, host_id, topic_id, set_ids, question_count) values
  (pg_temp.id(301), 'K7Q2PX', pg_temp.id(1), pg_temp.id(101), array[pg_temp.id(201), pg_temp.id(202)], 7);
insert into public.game_players (id, game_id, user_id, nickname, avatar) values
  (pg_temp.id(401), pg_temp.id(301), pg_temp.id(1), 'Host', '1-1-1'), (pg_temp.id(402), pg_temp.id(301), pg_temp.id(2), 'Ben', '1-1-1'),
  (pg_temp.id(403), pg_temp.id(301), pg_temp.id(3), 'Cat', '1-1-1');

create function pg_temp.lobby(topic int, sets int[], n int, t int, caller int default 1) returns void language sql as
  $$select public.update_lobby(pg_temp.id(301), pg_temp.id(caller), pg_temp.id(topic), (select array_agg(pg_temp.id(s)) from unnest(sets) s), n, t)$$;
create function pg_temp.g() returns text language sql as
  $$select concat_ws(' ', right(topic_id::text, 3), cardinality(set_ids), question_count, time_per_question_sec) from public.games where id = pg_temp.id(301)$$;

select results_eq($$select name, published, drafts from public.usable_sets(pg_temp.id(1), pg_temp.id(101)) where not is_general order by name$$,
  $$values ('Drafts', 0, 2), ('Four', 4, 0), ('Three', 3, 0)$$, 'usable sets with their counts');
select is((select count(*)::int from public.usable_sets(pg_temp.id(1), pg_temp.id(104))), 0, 'not someone else''s sets');

select lives_ok('select pg_temp.lobby(null, null, 5, 30)', 'count and time');
select is(pg_temp.g(), '101 2 5 30', 'other settings stay');
select throws_ok('select pg_temp.lobby(null, null, 8, null)', 'P0001', 'bad_question_count', 'more than the pool');
select throws_ok('select pg_temp.lobby(null, null, 0, null)', 'P0001', 'bad_question_count', 'zero questions');
select lives_ok('select pg_temp.lobby(null, array[201, 201, 203], null, null)', 'fewer sets');
select is(pg_temp.g(), '101 2 3 30', 'the count goes down to fit, and a repeated set counts once');
select throws_ok('select pg_temp.lobby(null, array[203], null, null)', 'P0001', 'no_playable_questions', 'drafts only');
select throws_ok('select pg_temp.lobby(null, array[204], null, null)', 'P0001', 'set_not_found', 'a set from another topic');
select throws_ok($$select public.update_lobby(pg_temp.id(301), pg_temp.id(1), null, '{}', null, null)$$, 'P0001', 'no_sets', 'no sets');
select throws_ok('select pg_temp.lobby(104, null, null, null)', 'P0001', 'topic_not_found', 'someone else''s topic');
select throws_ok('select pg_temp.lobby(103, null, null, null)', 'P0001', 'no_playable_questions', 'a topic with no questions');
select lives_ok('select pg_temp.lobby(102, null, null, null)', 'change topic');
select is(pg_temp.g(), '102 1 10 30', 'all its sets, and the default count');
select lives_ok('select pg_temp.lobby(102, null, 12, null)', 'the same topic with a count');
select is(pg_temp.g(), '102 1 12 30', 'the same topic keeps the sets');
select throws_ok('select pg_temp.lobby(101, array[204], 1, 10)', 'P0001', 'set_not_found', 'topic and sets must match');
select throws_ok('select pg_temp.lobby(null, null, 1, null, 2)', 'P0001', 'not_host', 'a player can''t change settings');
delete from public.question_sets where id = pg_temp.id(204);
select lives_ok('select pg_temp.lobby(null, null, null, 15)', 'time can change after the ticked set was deleted');
select throws_ok('select pg_temp.lobby(null, null, 1, null)', 'P0001', 'no_playable_questions', 'but not the count');

select lives_ok($$select public.update_player(pg_temp.id(301), pg_temp.id(2), 'BEN', null)$$, 'a player renames themselves');
select throws_ok($$select public.update_player(pg_temp.id(301), pg_temp.id(2), 'cat', null)$$, '23505', null, 'a taken name');
select throws_ok($$select public.update_player(pg_temp.id(301), pg_temp.id(4), 'Dan', null)$$, 'P0001', 'not_a_player', 'an outsider has no player');
select throws_ok($$select public.remove_player(pg_temp.id(301), pg_temp.id(2), pg_temp.id(403))$$, 'P0001', 'not_host', 'players can''t remove each other');
select throws_ok($$select public.remove_player(pg_temp.id(301), pg_temp.id(1), pg_temp.id(401))$$, 'P0001', 'host_stays', 'the host stays');
select lives_ok($$select public.remove_player(pg_temp.id(301), pg_temp.id(2), pg_temp.id(402))$$, 'a player leaves');
select lives_ok($$select public.remove_player(pg_temp.id(301), pg_temp.id(1), pg_temp.id(403))$$, 'the host removes a player');
select is((select string_agg(nickname, ',') from public.game_players where game_id = pg_temp.id(301)), 'Host', 'only the host is left');

update public.games set status = 'starting' where id = pg_temp.id(301);
select throws_ok('select pg_temp.lobby(null, null, null, 9)', 'P0001', 'game_started', 'no settings once the game starts');
select throws_ok($$select public.update_player(pg_temp.id(301), pg_temp.id(1), 'New', null)$$, 'P0001', 'game_started', 'no new name either');
select throws_ok($$select public.remove_player(pg_temp.id(301), pg_temp.id(1), pg_temp.id(401))$$, 'P0001', 'game_started', 'and nobody leaves');
select ok(not exists (select 1 from unnest(array['usable_sets', 'lock_lobby', 'update_lobby', 'update_player', 'remove_player']) f
  join pg_proc p on p.proname = f and p.pronamespace = 'public'::regnamespace
  where has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')), 'browsers cannot call them');
select * from finish();
rollback;
