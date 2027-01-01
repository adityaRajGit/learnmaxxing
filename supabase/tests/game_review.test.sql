begin;
select plan(13);
create function pg_temp.id(n int) returns uuid language sql immutable as $$select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid$$;
insert into auth.users (id, email) select pg_temp.id(n), 'pgtap' || n || '@test.dev' from generate_series(1, 4) n;
insert into public.games (id, code, host_id, question_count, status, current_index) values (pg_temp.id(301), 'K7Q2PX', pg_temp.id(1), 4, 'reveal', 2);
insert into public.game_players (id, game_id, user_id, nickname, avatar, joined_at_index)
  select pg_temp.id(400 + n), pg_temp.id(301), pg_temp.id(n), 'P' || n, '1-1-1', case n when 3 then 2 else 0 end from generate_series(1, 3) n;
insert into public.game_questions (game_id, index, text, options, correct_index, explanation) select pg_temp.id(301), i, 'Q' || i, array['a','b','c','d'], 2, 'Because ' || i from generate_series(0, 3) i;
-- P1: right, wrong, nothing. P2: right (faster), right, right. P3 joined at the third question and had it right.
insert into public.answers (game_id, player_id, question_index, choice_index, is_correct, response_ms) values
  (pg_temp.id(301), pg_temp.id(401), 0, 2, true, 900), (pg_temp.id(301), pg_temp.id(401), 1, 0, false, 900),
  (pg_temp.id(301), pg_temp.id(402), 0, 2, true, 100), (pg_temp.id(301), pg_temp.id(402), 1, 2, true, 100), (pg_temp.id(301), pg_temp.id(402), 2, 2, true, 500),
  (pg_temp.id(301), pg_temp.id(403), 2, 2, true, 400);
create function pg_temp.r(u int, path text) returns jsonb language sql as $$select jsonb_path_query_array(public.game_review(pg_temp.id(301), pg_temp.id(u)), path::jsonpath)$$;

select throws_ok($$select pg_temp.r(1, '$')$$, 'P0001', 'game_not_finished', 'not before the game is over, even at a reveal');
update public.games set status = 'finished' where id = pg_temp.id(301);
select throws_ok($$select pg_temp.r(4, '$')$$, 'P0001', 'not_a_player', 'outsiders can''t read it');
select throws_ok($$select public.game_review(pg_temp.id(999), pg_temp.id(1))$$, 'P0001', 'game_not_found', 'unknown game');
select is(pg_temp.r(1, '$[*].text'), '["Q0", "Q1", "Q2"]', 'only questions that were shown, in order');
select is(pg_temp.r(1, '$[*].result'), '["right", "wrong", "no_answer"]', 'own results');
select is(pg_temp.r(1, '$[*].choice_index'), '[2, 0, null]', 'own choices');
select is(pg_temp.r(3, '$[*].result'), '["joined_later", "joined_later", "right"]', 'questions from before joining');
select is(pg_temp.r(1, '$[*].could_answer'), '[2, 2, 3]', 'who could answer each');
select is(pg_temp.r(1, '$[0].right[*]'), jsonb_build_array(pg_temp.id(402), pg_temp.id(401)), 'who had it right, fastest first');
select is(pg_temp.r(1, '$[2].right[*]'), jsonb_build_array(pg_temp.id(403), pg_temp.id(402)), 'late joiners count too');
select is(pg_temp.r(1, '$[1].explanation'), '["Because 1"]', 'explanation');
update public.games set current_index = null where id = pg_temp.id(301);
select is(pg_temp.r(1, '$[*].text'), '[]', 'nothing if the game ended before the first question');
select ok(not has_function_privilege('authenticated', 'public.game_review(uuid, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.game_review(uuid, uuid)', 'execute'), 'browsers cannot call it');
select * from finish();
rollback;
