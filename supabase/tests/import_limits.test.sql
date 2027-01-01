begin;
select plan(25);
-- Runs made by other tests and by hand must not count here.
delete from public.documents;
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) select pg_temp.id(n), 'pgtap' || n || '@test.dev' from generate_series(1, 2) n;
insert into public.topics (id, name, owner_id) values (pg_temp.id(101), 'Pgtap', pg_temp.id(1));
-- Run n of a user, with its own empty set.
create function pg_temp.run(n int, u int, s text default 'generating') returns void language sql as $$
  insert into public.question_sets (id, topic_id, owner_id, name, origin) values (pg_temp.id(200 + n), pg_temp.id(101), pg_temp.id(u), 'Set ' || n, 'ai');
  insert into public.documents (id, owner_id, set_id, filename, status, generating_started_at)
  values (pg_temp.id(300 + n), pg_temp.id(u), pg_temp.id(200 + n), 'a.txt', s, case s when 'generating' then now() end);
$$;
create function pg_temp.claim(n int, per_user int default 3, per_day int default 200) returns void language sql as $$select public.claim_import(pg_temp.id(300 + n), per_user, per_day)$$;
create function pg_temp.counted(u int) returns int language sql as $$select count(quota_counted_at)::int from public.documents where owner_id = pg_temp.id(u)$$;

select pg_temp.run(1, 1, 'uploaded');
select throws_ok($$select pg_temp.claim(1)$$, 'P0001', 'import_not_running', 'a run must start first');
select is(public.start_import(pg_temp.id(301), pg_temp.id(2)), false, 'nobody starts someone else''s run');
select is(public.start_import(pg_temp.id(301), pg_temp.id(1)), true, 'the owner starts it');
select is(public.start_import(pg_temp.id(301), pg_temp.id(1)), false, 'once');
select lives_ok($$select pg_temp.claim(1)$$, 'the first import counts');
select throws_ok($$select pg_temp.claim(1)$$, 'P0001', 'import_not_running', 'and only once');

select pg_temp.run(n, 1) from generate_series(2, 4) n;
select pg_temp.claim(n) from generate_series(2, 3) n;
select throws_ok($$select pg_temp.claim(4)$$, 'P0001', 'user_limit', 'the 4th import is refused');
select lives_ok($$select pg_temp.claim(4, null)$$, 'but not for an admin');
select is(pg_temp.counted(1), 4, 'whose import still counts');
delete from public.question_sets where id = pg_temp.id(201);
select is(pg_temp.counted(1), 4, 'deleting the set doesn''t give the import back');

select pg_temp.run(5, 2);
select throws_ok($$select pg_temp.claim(5, 3, 4)$$, 'P0001', 'day_limit', 'the site''s limit for the day');
select throws_ok($$select pg_temp.claim(5, null, 4)$$, 'P0001', 'day_limit', 'holds for admins too');
update public.documents set quota_counted_at = date_trunc('day', now(), 'UTC') - interval '1 second' where id = pg_temp.id(302);
select lives_ok($$select pg_temp.claim(5, 3, 4)$$, 'yesterday''s imports don''t count toward it');

select is(public.fail_import(pg_temp.id(303), 'AI service busy. Try again.', true, 100, 5), true, 'a failure on our side');
select results_eq($$select status, error, quota_counted_at is null, quota_refunded_at is not null, set_id, input_tokens from public.documents where id = pg_temp.id(303)$$,
  $$values ('failed', 'AI service busy. Try again.', true, true, null::uuid, 100)$$, 'gives the import back');
select is_empty($$select 1 from public.question_sets where id = pg_temp.id(203)$$, 'and its empty set is gone');
select is(public.fail_import(pg_temp.id(303), 'Again', false), false, 'a run ends once');
insert into public.questions (set_id, position, text, options, correct_index) values (pg_temp.id(204), 0, 'Typed meanwhile', array['a','b','c','d'], 0);
select public.fail_import(pg_temp.id(304), 'The AI declined to process this document.', false);
select results_eq($$select quota_counted_at is not null, quota_refunded_at is null, set_id from public.documents where id = pg_temp.id(304)$$,
  $$values (true, true, pg_temp.id(204))$$, 'a refusal counts, and a set with questions stays');

select pg_temp.run(6, 2); select pg_temp.run(7, 2); select pg_temp.run(8, 2, 'uploaded'); select pg_temp.run(9, 2, 'uploaded');
select pg_temp.claim(6);
update public.documents set generating_started_at = clock_timestamp() - interval '301 seconds' where id = pg_temp.id(306);
update public.documents set generating_started_at = clock_timestamp() - interval '290 seconds' where id = pg_temp.id(307);
update public.documents set created_at = clock_timestamp() - interval '16 minutes' where id = pg_temp.id(308);
select is(public.expire_imports(), 2, 'ends what is stuck');
select results_eq($$select error, quota_counted_at is null, quota_refunded_at is not null from public.documents where id = pg_temp.id(306)$$,
  $$values ('Generation timed out. Try again.', true, true)$$, 'a run over 5 minutes is refunded');
select results_eq($$select error, quota_refunded_at is null from public.documents where id = pg_temp.id(308)$$,
  $$values ('The upload didn''t finish. Try again.', true)$$, 'an upload that was never started used no import');
select results_eq($$select status from public.documents where id in (pg_temp.id(307), pg_temp.id(309)) order by id$$, $$values ('generating'), ('uploaded')$$, 'the others go on');
select is(public.expire_imports(), 0, 'and nothing ends twice');

delete from auth.users where id = pg_temp.id(2);
select is(pg_temp.counted(2), 0, 'deleting an account deletes its runs');
select is((select count(*)::int from unnest(array['start_import(uuid, uuid)', 'claim_import(uuid, int, int)', 'fail_import(uuid, text, boolean, int, int)', 'expire_imports()']) f
  where has_function_privilege('authenticated', ('public.' || f)::regprocedure, 'execute')), 0, 'browsers cannot call any of it');
select * from finish();
rollback;
