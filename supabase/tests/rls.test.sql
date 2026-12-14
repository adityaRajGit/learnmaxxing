begin;
select plan(12);
create schema tests;
create function tests.act_as(uid uuid, anon boolean) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'is_anonymous', anon)::text, true);
  set local role authenticated;
end $$;
grant usage on schema tests to authenticated;
grant execute on function tests.act_as(uuid, boolean) to authenticated;

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev', false), ('00000000-0000-0000-0000-0000000000b1', 'b@test.dev', false), ('00000000-0000-0000-0000-0000000000ad', 'ad@test.dev', false), ('00000000-0000-0000-0000-0000000000c9', null, true);
insert into public.topics (id, name, owner_id) values
  ('00000000-0000-0000-0000-000000000101', 'Chemistry', null), ('00000000-0000-0000-0000-000000000102', 'Drawing', '00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-000000000103', 'Poetry', '00000000-0000-0000-0000-0000000000b1');
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  ('00000000-0000-0000-0000-000000000209', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000ad', 'General', true, 'manual'),
  ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-0000000000b1', 'B private', false, 'manual');
insert into public.questions (set_id, position, text, options, correct_index, status) values
  ('00000000-0000-0000-0000-000000000209', 0, 'Q1', array['a','b','c','d'], 0, 'published'), ('00000000-0000-0000-0000-000000000203', 0, 'Q2', array['a','b','c','d'], 0, 'published');
insert into public.games (id, code, host_id, set_ids, question_count) values ('00000000-0000-0000-0000-000000000301', 'K7Q2PX', '00000000-0000-0000-0000-0000000000a1', '{}', 1);
insert into public.game_players (game_id, user_id, nickname, avatar) values ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-0000000000a1', 'Riya', '1-2-3');

select tests.act_as('00000000-0000-0000-0000-0000000000a1', false);
select is((select count(*) from public.topics)::int, 2, 'A sees general + own topics only');
select is((select count(*) from public.question_sets where id = '00000000-0000-0000-0000-000000000203')::int, 0, 'A cannot see B''s set');
select is((select count(*) from public.questions)::int, 0, 'A cannot read general or B''s questions');
select is((select published_count from public.list_general_sets('00000000-0000-0000-0000-000000000101') where id = '00000000-0000-0000-0000-000000000209')::int, 1, 'general set listed with count');
select lives_ok($$insert into public.topics (name, owner_id) values ('Physics A', '00000000-0000-0000-0000-0000000000a1')$$, 'A creates own private topic');
select throws_ok($$insert into public.topics (name, owner_id) values ('Hack', '00000000-0000-0000-0000-0000000000b1')$$, '42501', null, 'cannot create topic for B');
select throws_ok($$insert into public.question_sets (topic_id, owner_id, name, is_general, origin) values ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'G', true, 'manual')$$, '42501', null, 'hosts cannot create general sets');
select is((select count(*) from public.games)::int + (select count(*) from public.game_players)::int + (select count(*) from public.answers)::int + (select count(*) from public.game_questions)::int, 0, 'game tables deny-all to clients');
select tests.act_as('00000000-0000-0000-0000-0000000000c9', true);
select is((select count(*) from public.topics)::int, 0, 'guest sees no topics');
select is((select count(*) from public.list_general_sets())::int, 0, 'guest gets no general sets');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000a1';
select is((select count(*) from public.topics where owner_id = '00000000-0000-0000-0000-0000000000a1')::int, 0, 'deleting A removes A''s private topics');
select ok((select host_id is null from public.games limit 1) and (select user_id is null from public.game_players limit 1), 'games and player rows survive with nulls');
select * from finish();
rollback;
