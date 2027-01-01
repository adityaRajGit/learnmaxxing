begin;
select plan(11);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev'), ('00000000-0000-0000-0000-0000000000b1', 'b@test.dev');
insert into public.topics (id, name, owner_id) values
  ('00000000-0000-0000-0000-000000000101', 'Pgtap general', null),
  ('00000000-0000-0000-0000-000000000102', 'Pgtap B', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000000103', 'Pgtap drafts', '00000000-0000-0000-0000-0000000000a1');
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', null, 'General', true, 'manual'),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'A', false, 'manual'),
  ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b1', 'B', false, 'manual'),
  ('00000000-0000-0000-0000-000000000204', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'A drafts', false, 'manual'),
  ('00000000-0000-0000-0000-000000000205', '00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-0000000000a1', 'Only drafts', false, 'manual');
insert into public.questions (set_id, position, text, options, correct_index, status)
select s, n, 'Q', array['a','b','c','d'], 0, st from (values
  ('00000000-0000-0000-0000-000000000201'::uuid, 2, 'published'), ('00000000-0000-0000-0000-000000000202', 1, 'published'),
  ('00000000-0000-0000-0000-000000000202', 1, 'draft'), ('00000000-0000-0000-0000-000000000203', 9, 'published'),
  ('00000000-0000-0000-0000-000000000204', 3, 'draft'), ('00000000-0000-0000-0000-000000000205', 3, 'draft')) v(s, c, st), generate_series(1, c) n;

select lives_ok($$select public.create_game('K7Q2PX', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000101', 'Ann', '1-2-3')$$, 'host creates a game');
select is((select question_count from public.games where code = 'K7Q2PX'), 3, 'pool is published questions in general and own sets');
select results_eq($$select unnest(set_ids) from public.games where code = 'K7Q2PX' order by 1$$,
  $$values ('00000000-0000-0000-0000-000000000201'::uuid), ('00000000-0000-0000-0000-000000000202'::uuid)$$, 'only usable sets are ticked');
select results_eq($$select status, time_per_question_sec::int from public.games where code = 'K7Q2PX'$$, $$values ('lobby', 20)$$, 'lobby with 20 seconds each');
select results_eq($$select p.nickname, p.avatar, p.user_id from public.game_players p join public.games g on g.id = p.game_id where g.code = 'K7Q2PX'$$,
  $$values ('Ann', '1-2-3', '00000000-0000-0000-0000-0000000000a1'::uuid)$$, 'host is the first player');
select lives_ok($$select public.create_game('K7Q2PY', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000101', 'Ben', '1-2-3')$$, 'another host uses the same topic');
select is((select question_count from public.games where code = 'K7Q2PY'), 10, 'count is capped at 10');
select throws_ok($$select public.create_game('K7Q2PX', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000101', 'Ann', '1-2-3')$$, '23505', null, 'a used code is refused');
select throws_ok($$select public.create_game('K7Q2PZ', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000103', 'Ann', '1-2-3')$$, 'P0001', 'no_playable_questions', 'drafts are not playable');
select throws_ok($$select public.create_game('K7Q2PZ', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000102', 'Ann', '1-2-3')$$, 'P0001', 'topic_not_found', 'another host''s topic is not found');
select ok(not has_function_privilege('authenticated', 'public.create_game(text, uuid, uuid, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.create_game(text, uuid, uuid, text, text)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
