begin;
select plan(11);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev'), ('00000000-0000-0000-0000-0000000000b1', 'b@test.dev');
insert into public.topics (id, name, owner_id) values ('00000000-0000-0000-0000-000000000101', 'Pgtap', '00000000-0000-0000-0000-0000000000a1');
insert into public.question_sets (id, topic_id, owner_id, name, origin) values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'A', 'manual');
insert into public.questions (id, set_id, position, text, options, correct_index, status) values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000201', 0, 'Q1', array['a','b','c','d'], 0, 'draft'),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000201', 1, 'Q2', array['a','b','c','d'], 0, 'draft'),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000201', 2, 'Q3', array['a','b','c','d'], 0, 'published');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select ok(not public.reorder_questions('00000000-0000-0000-0000-000000000201', array['00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001']::uuid[]), 'another host cannot reorder');
select is(public.set_questions_status('00000000-0000-0000-0000-000000000201', null, 'published'), 0, 'another host cannot publish');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","is_anonymous":false}', true);
select ok(not public.reorder_questions('00000000-0000-0000-0000-000000000201', array['00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001']::uuid[]), 'a missing id is refused');
select ok(not public.reorder_questions('00000000-0000-0000-0000-000000000201', array['00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001']::uuid[]), 'a repeated id is refused');
select results_eq($$select text from public.questions order by position$$, array['Q1','Q2','Q3'], 'refused calls change nothing');
select ok(public.reorder_questions('00000000-0000-0000-0000-000000000201', array['00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002']::uuid[]), 'owner reorders');
select results_eq($$select text from public.questions order by position$$, array['Q3','Q1','Q2'], 'new order saved');
select is(public.set_questions_status('00000000-0000-0000-0000-000000000201', array['00000000-0000-0000-0000-000000000001']::uuid[], 'published'), 1, 'publish one');
select is(public.set_questions_status('00000000-0000-0000-0000-000000000201', null, 'published'), 1, 'publish all counts only the drafts left');
select throws_ok($$select public.set_questions_status('00000000-0000-0000-0000-000000000201', null, 'nope')$$, '23514', null, 'unknown status refused');
reset role;
select ok(not has_function_privilege('anon', 'public.reorder_questions(uuid, uuid[])', 'execute')
  and not has_function_privilege('anon', 'public.set_questions_status(uuid, uuid[], text)', 'execute'), 'visitors cannot call them');
select * from finish();
rollback;
