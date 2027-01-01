begin;
select plan(12);
-- Runs made by other tests and by hand must not count here.
delete from public.documents;
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) values (pg_temp.id(1), 'pgtap1@test.dev');
insert into public.topics (id, name, owner_id) values (pg_temp.id(101), 'Pgtap', pg_temp.id(1));
create function pg_temp.run(n int) returns void language sql as $$
  insert into public.question_sets (id, topic_id, owner_id, name, origin) values (pg_temp.id(200 + n), pg_temp.id(101), pg_temp.id(1), 'Set ' || n, 'ai');
  insert into public.documents (id, owner_id, set_id, filename, status, generating_started_at)
  values (pg_temp.id(300 + n), pg_temp.id(1), pg_temp.id(200 + n), 'a.txt', 'generating', now());
$$;
create function pg_temp.save(n int) returns text language sql as $$
  select public.save_import(pg_temp.id(300 + n), '[
    {"text": "One", "options": ["a", "b", "c", "d"], "correctIndex": 3, "explanation": "Because.", "sourceQuote": "One is d."},
    {"text": "Two", "options": ["e", "f", "g", "h"], "correctIndex": 0, "explanation": null, "sourceQuote": null}]', 900, 80);
$$;

select pg_temp.run(n) from generate_series(1, 4) n;
insert into public.questions (set_id, position, text, options, correct_index, status) values (pg_temp.id(201), 4, 'By hand', array['a','b','c','d'], 1, 'published');
select is(pg_temp.save(1), 'saved', 'saves a running import');
select results_eq($$select position, text, options, correct_index::int, explanation, source_quote, status from public.questions where set_id = pg_temp.id(201) order by position$$,
  $$values (4, 'By hand', array['a','b','c','d'], 1, null, null, 'published'),
    (5, 'One', array['a','b','c','d'], 3, 'Because.', 'One is d.', 'draft'), (6, 'Two', array['e','f','g','h'], 0, null, null, 'draft')$$,
  'as drafts, in order, after what the host added meanwhile');
select results_eq($$select status, generated_count, input_tokens, output_tokens from public.documents where id = pg_temp.id(301)$$, $$values ('done', 2, 900, 80)$$, 'and ends the run');
select is(pg_temp.save(1), 'not_running', 'once');
select is((select count(*)::int from public.questions where set_id = pg_temp.id(201)), 3, 'without doubling the questions');

select public.fail_import(pg_temp.id(302), 'Generation timed out. Try again.', true);
select is(pg_temp.save(2), 'not_running', 'a run that timed out stays over');
delete from public.question_sets where id = pg_temp.id(203);
select is(pg_temp.save(3), 'set_deleted', 'a deleted set gets no questions');
select is((select status from public.documents where id = pg_temp.id(303)), 'generating', 'and the caller ends that run');
select throws_ok($$select public.save_import(pg_temp.id(304), '[{"text": "x", "options": ["a", "a", "c", "d"], "correctIndex": 0}]', 1, 1)$$, '23514', null, 'the table''s own rules still hold');

-- The day's limit. Run 4 was answered but refunded, and run 2 was refunded without an answer.
select public.claim_import(pg_temp.id(304), 3, 200);
select public.fail_import(pg_temp.id(304), 'Too many questions for this document. Try fewer.', true, 900, 16000);
select pg_temp.run(5);
select throws_ok($$select public.claim_import(pg_temp.id(305), 3, 1)$$, 'P0001', 'day_limit', 'a refunded answer still counts toward the day');
select lives_ok($$select public.claim_import(pg_temp.id(305), 1, 2)$$, 'but not toward the host''s imports, and a refund without an answer toward neither');
select is((select count(*)::int from unnest(array['anon', 'authenticated']) r where has_function_privilege(r, 'public.save_import(uuid, jsonb, int, int)', 'execute')), 0, 'browsers cannot call it');
select * from finish();
rollback;
