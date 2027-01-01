begin;
select plan(21);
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
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  ('00000000-0000-0000-0000-0000000002a1', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', 'A private', false, 'manual');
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
select throws_ok('select 1 from public.games', '42501', null, 'game tables deny-all to clients');
select is((select count(*) from public.list_general_sets())::int, 1, 'A lists exactly one general set');
select is((select id from public.list_general_sets()), '00000000-0000-0000-0000-000000000209'::uuid, 'and it is the general one');
select is((select count(*) from public.question_sets where id = '00000000-0000-0000-0000-000000000209')::int, 0, 'general sets not directly selectable');
select throws_ok($$insert into public.question_sets (topic_id, owner_id, name, origin) values ('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-0000000000a1', 'Sneak', 'manual')$$, '42501', null, 'cannot put a set under B''s topic');
select throws_ok($$update public.question_sets set is_general = true where id = '00000000-0000-0000-0000-0000000002a1'$$, '42501', null, 'cannot promote own set to general');
select tests.act_as('00000000-0000-0000-0000-0000000000ad', false);
select is((select count(*) from public.questions)::int, 0, 'admin owner cannot read general questions via client');
delete from public.question_sets where id = '00000000-0000-0000-0000-000000000209';
update public.question_sets set name = 'Renamed', is_general = false where id = '00000000-0000-0000-0000-000000000209';
reset role;
select ok(exists (select 1 from public.question_sets where id = '00000000-0000-0000-0000-000000000209' and is_general and name = 'General'), 'client cannot delete, rename or privatize general set');
select tests.act_as('00000000-0000-0000-0000-0000000000c9', true);
select is((select count(*) from public.topics)::int, 0, 'guest sees no topics');
select is((select count(*) from public.list_general_sets())::int, 0, 'guest gets no general sets');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000a1';
select is((select count(*) from public.topics where owner_id = '00000000-0000-0000-0000-0000000000a1')::int, 0, 'deleting A removes A''s private topics');
select ok((select host_id is null from public.games where id = '00000000-0000-0000-0000-000000000301') and (select bool_and(user_id is null) from public.game_players where game_id = '00000000-0000-0000-0000-000000000301'), 'games and player rows survive with nulls');
-- Story #2
select is_empty($$
  select r, t, p from unnest(array['anon', 'authenticated']) r,
    unnest(array['games', 'game_questions', 'game_players', 'answers']) t,
    unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) p
  where has_table_privilege(r, 'public.' || t, p)
$$, 'clients have no privileges on game tables');
select is_empty($$
  select policyname from pg_policies
  where schemaname = 'public'
    and regexp_replace(coalesce(qual, '') || coalesce(with_check, ''), 'SELECT (auth\.uid|(public\.)?is_host)\(\)', '', 'g') ~ '(uid|is_host)\(\)'
$$, 'policies call auth.uid() and is_host() once per query');
select * from finish();
rollback;
