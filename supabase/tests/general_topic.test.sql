begin;
select plan(7);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev'), ('00000000-0000-0000-0000-0000000000ad', 'ad@test.dev');
insert into public.topics (id, name, owner_id) values
  ('00000000-0000-0000-0000-000000000101', 'Pgtap busy', null),
  ('00000000-0000-0000-0000-000000000102', 'Pgtap free', null),
  ('00000000-0000-0000-0000-000000000103', 'Pgtap private', '00000000-0000-0000-0000-0000000000a1');
insert into public.question_sets (topic_id, owner_id, name, is_general, origin) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'A private', false, 'manual'),
  ('00000000-0000-0000-0000-000000000102', null, 'General', true, 'manual'),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000ad', 'Admin private', false, 'manual');

select throws_ok($$select public.delete_general_topic('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000ad')$$,
  'P0001', 'topic_has_other_users_sets', 'refused while another user has a set in it');
select ok(public.delete_general_topic('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000ad'), 'deleted when only general and own sets are in it');
select is((select count(*) from public.question_sets where topic_id = '00000000-0000-0000-0000-000000000102')::int, 0, 'its sets are gone');
select ok(not public.delete_general_topic('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-0000000000ad'), 'never touches a private topic');
select is((select count(*) from public.topics where id = '00000000-0000-0000-0000-000000000103')::int, 1, 'private topic still there');
select ok(not has_function_privilege('authenticated', 'public.delete_general_topic(uuid, uuid)', 'execute'), 'hosts cannot call it');
select ok(not has_function_privilege('anon', 'public.delete_general_topic(uuid, uuid)', 'execute'), 'visitors cannot call it');
select * from finish();
rollback;
