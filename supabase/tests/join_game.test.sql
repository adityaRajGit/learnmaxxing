begin;
select plan(14);
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, 'pgtap' || n || '@test.dev' from generate_series(1, 60) n;
create function pg_temp.u(n int) returns uuid language sql as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into public.games (id, code, question_count) values ('00000000-0000-0000-0000-000000000301', 'K7Q2PX', 10), ('00000000-0000-0000-0000-000000000302', 'K7Q2PY', 10);
create function pg_temp.j(n int, name text) returns int language sql as
  $$select joined_at_index from public.join_game('00000000-0000-0000-0000-000000000301', pg_temp.u(n), name, '1-2-3')$$;
create function pg_temp.phase(s text, i int) returns void language sql as
  $$update public.games set status = s, current_index = i where id = '00000000-0000-0000-0000-000000000301'$$;

select is(pg_temp.j(1, 'Ann'), 0, 'joins in the lobby at 0');
select throws_ok($$select pg_temp.j(2, 'aNN')$$, '23505', null, 'names are unique ignoring case');
select pg_temp.phase('starting', null);
select is(pg_temp.j(2, 'Ben'), 0, 'joins while starting at 0');
select pg_temp.phase('question', 3);
select is(pg_temp.j(3, 'Cat'), 3, 'joins during question 4 at index 3');
select pg_temp.phase('reveal', 3);
select is(pg_temp.j(4, 'Dan'), 4, 'joins during a reveal at the next question');
select pg_temp.phase('question', 9);
select is(pg_temp.j(5, 'Eve'), 9, 'joins during the last question');
select pg_temp.phase('reveal', 9);
select throws_ok($$select pg_temp.j(6, 'Fay')$$, 'P0001', 'game_finishing', 'refused from the last reveal');
select is(pg_temp.j(3, 'Other'), 3, 'a returning player gets in during the last reveal');
select pg_temp.phase('finished', 9);
select throws_ok($$select pg_temp.j(6, 'Fay')$$, 'P0001', 'game_finishing', 'refused when finished');
select results_eq($$select nickname, score from public.join_game('00000000-0000-0000-0000-000000000301', pg_temp.u(3), 'Other', '0-0-0')$$,
  $$values ('Cat', 0)$$, 'a returning player keeps their row when finished');

insert into public.game_players (game_id, user_id, nickname, avatar)
select '00000000-0000-0000-0000-000000000302', pg_temp.u(n), 'P' || n, '1-2-3' from generate_series(1, 50) n;
select throws_ok($$select public.join_game('00000000-0000-0000-0000-000000000302', pg_temp.u(51), 'Late', '1-2-3')$$, 'P0001', 'game_full', 'the 51st player is refused');
select lives_ok($$select public.join_game('00000000-0000-0000-0000-000000000302', pg_temp.u(50), 'x', '1-2-3')$$, 'a returning player fits in a full game');
select throws_ok($$select public.join_game(pg_temp.u(999), pg_temp.u(1), 'x', '1-2-3')$$, 'P0001', 'game_not_found', 'unknown game');
select ok(not has_function_privilege('authenticated', 'public.join_game(uuid, uuid, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.join_game(uuid, uuid, text, text)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
