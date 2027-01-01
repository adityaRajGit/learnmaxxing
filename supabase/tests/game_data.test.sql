begin;
select plan(10);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev');
insert into public.topics (id, name, icon, owner_id) select '00000000-0000-0000-0000-000000000101', 'Pgtap', icon, '00000000-0000-0000-0000-0000000000a1' from (values ('atom')) v(icon);
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'Notes', false, 'manual');
insert into public.questions (set_id, position, text, options, correct_index, status) values
  ('00000000-0000-0000-0000-000000000201', 0, 'Q1', array['a','b','c','d'], 0, 'published'),
  ('00000000-0000-0000-0000-000000000201', 1, 'Q2', array['a','b','c','d'], 0, 'draft');
insert into public.games (id, code, host_id, topic_id, set_ids, question_count, status, current_index) values
  ('00000000-0000-0000-0000-000000000301', 'K7Q2PX', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000101',
   array['00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000299']::uuid[], 2, 'question', 1);
insert into public.game_players (id, game_id, user_id, nickname, avatar, joined_at) values
  ('00000000-0000-0000-0000-000000000402', '00000000-0000-0000-0000-000000000301', null, 'Ben', '1-2-3', now()),
  ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-0000000000a1', 'Ann', '1-2-3', now() - interval '1 minute');
insert into public.game_questions (game_id, index, text, options, correct_index) select '00000000-0000-0000-0000-000000000301', i, 'G' || i, array['a','b','c','d'], 2 from generate_series(0, 1) i;
insert into public.answers (game_id, player_id, question_index, choice_index, is_correct, response_ms, points)
select '00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000401', i, 2, true, 100, 900 + i from generate_series(0, 1) i;

create temp table d as select public.game_data('K7Q2PX') as j;
select is((select j -> 'topic' ->> 'name' from d), 'Pgtap', 'topic');
select is((select j -> 'sets' from d), '[]'::jsonb, 'no sets outside the lobby');
select is((select jsonb_path_query_array(j, '$.players[*].nickname') from d), '["Ann", "Ben"]'::jsonb, 'players in join order');
select is((select j -> 'question' ->> 'text' from d), 'G1', 'only the current question');
select is((select jsonb_path_query_array(j, '$.answers[*].points') from d), '[901]'::jsonb, 'only answers to the current question');
update public.games set status = 'lobby';
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'Other', false, 'manual');
select is(public.game_data('K7Q2PX') -> 'sets', '[
  {"id": "00000000-0000-0000-0000-000000000201", "name": "Notes", "published": 1, "drafts": 1, "ticked": true},
  {"id": "00000000-0000-0000-0000-000000000202", "name": "Other", "published": 0, "drafts": 0, "ticked": false}]'::jsonb, 'usable sets that still exist, in the lobby');
select ok(public.game_data('K7Q2PX') -> 'topics' @> '[{"name": "Pgtap"}]', 'topics the host can pick');
delete from public.topics where id = '00000000-0000-0000-0000-000000000101';
select is((select public.game_data('K7Q2PX') -> 'sets'), '[]'::jsonb, 'works after the topic is deleted');
select is(public.game_data('222222'), null, 'unknown code');
select ok(not has_function_privilege('authenticated', 'public.game_data(text)', 'execute')
  and not has_function_privilege('anon', 'public.game_data(text)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
