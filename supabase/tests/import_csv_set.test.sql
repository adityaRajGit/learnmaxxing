begin;
select plan(8);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev'), ('00000000-0000-0000-0000-0000000000b1', 'b@test.dev');
insert into public.topics (id, name, owner_id) values
  ('00000000-0000-0000-0000-000000000101', 'Pgtap general', null), ('00000000-0000-0000-0000-000000000102', 'Pgtap B', '00000000-0000-0000-0000-0000000000b1');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select lives_ok($$select public.import_csv_set('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'Mine', false,
  '[{"text":"Q1","options":["Paris, France","b","c","d"],"correctIndex":3,"explanation":null},{"text":"Q2","options":["d","c","b","a"],"correctIndex":0,"explanation":"Why"}]')$$, 'host imports a set');
select results_eq($$select text, options, correct_index::int, explanation, status from public.questions order by position$$,
  $$values ('Q1', array['Paris, France','b','c','d'], 3, null, 'published'), ('Q2', array['d','c','b','a'], 0, 'Why', 'published')$$, 'questions keep their order and content');
select is((select origin from public.question_sets), 'csv', 'origin is csv');
select throws_ok($$select public.import_csv_set('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'Broken', false,
  '[{"text":"Q1","options":["a","b","c","d"],"correctIndex":0},{"text":"Q2","options":["a","b","c"],"correctIndex":0}]')$$, '23514', null, 'a bad question is refused');
select is((select count(*) from public.question_sets where name = 'Broken')::int, 0, 'and leaves no set behind');
select throws_ok($$select public.import_csv_set('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'G', true, '[]')$$, '42501', null, 'hosts cannot import general sets');
select throws_ok($$select public.import_csv_set('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000a1', 'Sneak', false, '[]')$$, '42501', null, 'hosts cannot import into another host''s topic');
reset role;
select ok(not has_function_privilege('anon', 'public.import_csv_set(uuid, uuid, text, boolean, jsonb)', 'execute'), 'visitors cannot call it');
select * from finish();
rollback;
