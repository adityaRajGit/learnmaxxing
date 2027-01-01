begin;
select plan(15);
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
create schema tests;
create function tests.act_as(uid uuid, anon boolean) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'is_anonymous', anon)::text, true);
  set local role authenticated;
end $$;
insert into auth.users (id, email, is_anonymous) values (pg_temp.id(1), 'pgtap1@test.dev', false), (pg_temp.id(2), 'pgtap2@test.dev', false), (pg_temp.id(3), null, true);
insert into public.topics (id, name, owner_id) values (pg_temp.id(101), 'Pgtap', pg_temp.id(1));
create temp table run (id uuid, path text);
grant select on run to authenticated;

insert into run (id) select public.create_import(pg_temp.id(1), pg_temp.id(101), 'Unit 3', false, 'Prüfung 3.pdf', 'pdf', 'application/pdf', '{"count": 10}');
update run set path = (select storage_path from public.documents d where d.id = run.id);
select results_eq($$select d.status, d.filename, s.name, s.origin, s.is_general from public.documents d join public.question_sets s on s.id = d.set_id where d.id = (select id from run)$$,
  $$values ('uploaded', 'Prüfung 3.pdf', 'Unit 3', 'ai', false)$$, 'makes a private AI set and its run');
select is((select path from run), pg_temp.id(1) || '/' || (select id from run) || '/document.pdf', 'the file goes to the owner''s folder');
select results_eq($$select public, file_size_limit from storage.buckets where id = 'documents'$$, $$values (false, 33554432::bigint)$$, 'the bucket is private, up to 32 MB');

create function pg_temp.upload(path text) returns text language sql as $$select format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'documents', path)$$;
select tests.act_as(pg_temp.id(2), false);
select throws_ok(pg_temp.upload((select path from run)), '42501', null, 'another host can''t upload to the run');
select throws_ok(pg_temp.upload(pg_temp.id(2) || '/x/document.pdf'), '42501', null, 'nor to their own folder without a run');
select is((select count(*)::int from public.documents), 0, 'nor see the run');
reset role;
select tests.act_as(pg_temp.id(3), true);
select throws_ok(pg_temp.upload((select path from run)), '42501', null, 'a guest can''t upload');
reset role;
select tests.act_as(pg_temp.id(1), false);
select lives_ok(pg_temp.upload((select path from run)), 'the owner can upload the file');
select is((select count(*)::int from storage.objects), 0, 'but can''t read it back');
select throws_ok($$insert into public.documents (owner_id, filename) values (pg_temp.id(1), 'x.pdf')$$, '42501', null, 'browsers can''t make runs themselves');
select is_empty($$update public.documents set status = 'done' returning id$$, 'or change them');
select is_empty($$delete from public.documents returning id$$, 'or delete them');
reset role;

delete from public.question_sets where topic_id = pg_temp.id(101);
select results_eq($$select count(*)::int, count(set_id)::int from public.documents where owner_id = pg_temp.id(1)$$, $$values (1, 0)$$, 'the run outlives its set');
select public.create_import(pg_temp.id(1), pg_temp.id(101), 'Set ' || n, false, 'a.txt', 'txt', 'text/plain', '{}') from generate_series(1, 4) n;
select throws_ok($$select public.create_import(pg_temp.id(1), pg_temp.id(101), 'Sixth', false, 'a.txt', 'txt', 'text/plain', '{}')$$, 'P0001', 'too_many_runs', 'at most 5 open runs');
select ok(not has_function_privilege('authenticated', 'public.create_import(uuid, uuid, text, boolean, text, text, text, jsonb)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
