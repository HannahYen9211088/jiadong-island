create schema if not exists jiadong_private;
revoke all on schema jiadong_private from public, anon, authenticated;
grant usage on schema jiadong_private to service_role;

create table jiadong_private.registration_attempts (
  network_key text primary key,
  period_start timestamptz not null,
  attempts integer not null
);
alter table jiadong_private.registration_attempts enable row level security;
grant select, insert, update, delete on jiadong_private.registration_attempts to service_role;

create function public.jiadong_registration_attempt(network_hash text) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  current_period timestamptz := date_bin(interval '15 minutes', now(), timestamptz '2000-01-01');
  attempts_now integer;
begin
  delete from jiadong_private.registration_attempts where period_start < current_period - interval '1 day';
  insert into jiadong_private.registration_attempts as attempts (network_key, period_start, attempts)
  values (network_hash, current_period, 1)
  on conflict (network_key) do update set
    attempts = case when attempts.period_start = current_period then least(attempts.attempts + 1, 9) else 1 end,
    period_start = current_period
  returning attempts into attempts_now;
  return attempts_now <= 8;
end;
$$;
revoke all on function public.jiadong_registration_attempt(text) from public, anon, authenticated;
grant execute on function public.jiadong_registration_attempt(text) to service_role;

create table public.jiadong_characters (
  player_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 16),
  avatar jsonb not null check (jsonb_typeof(avatar) = 'object' and octet_length(avatar::text) <= 1024)
);
alter table public.jiadong_characters enable row level security;
revoke all on public.jiadong_characters from anon, authenticated;
grant select, insert, update on public.jiadong_characters to authenticated;
create policy own_character_select on public.jiadong_characters for select to authenticated using ((select auth.uid()) = player_id);
create policy own_character_insert on public.jiadong_characters for insert to authenticated with check ((select auth.uid()) = player_id);
create policy own_character_update on public.jiadong_characters for update to authenticated using ((select auth.uid()) = player_id) with check ((select auth.uid()) = player_id);

create table public.jiadong_records (
  player_id uuid not null references auth.users(id) on delete cascade,
  game text not null check (game in ('orange','shop')),
  nickname text not null check (char_length(btrim(nickname)) between 1 and 16),
  value integer not null,
  achieved_at timestamptz not null default now(),
  primary key (player_id, game),
  check ((game = 'orange' and value between 0 and 750) or (game = 'shop' and value between 1000 and 86400000))
);
alter table public.jiadong_records enable row level security;
revoke all on public.jiadong_records from anon, authenticated;
grant select on public.jiadong_records to anon, authenticated;
create policy read_game_records on public.jiadong_records for select to anon, authenticated using (true);
create index jiadong_orange_rank on public.jiadong_records (value desc, achieved_at, player_id) where game = 'orange';
create index jiadong_shop_rank on public.jiadong_records (value, achieved_at, player_id) where game = 'shop';
alter publication supabase_realtime add table public.jiadong_records;

-- Only this function may write records. The account is resolved from the bearer token.
create function jiadong_private.submit_record(game_code text, result integer) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  player_nickname text;
begin
  if account_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select nickname into player_nickname from public.jiadong_characters where player_id = account_id;
  if player_nickname is null then raise exception 'Character required'; end if;
  insert into public.jiadong_records as records (player_id, game, nickname, value)
  values (account_id, game_code, player_nickname, result)
  on conflict (player_id, game) do update
  set nickname = excluded.nickname,
      value = case when game_code = 'orange' then greatest(records.value,excluded.value)
                   else least(records.value,excluded.value) end,
      achieved_at = case when (game_code = 'orange' and excluded.value > records.value)
                           or (game_code = 'shop' and excluded.value < records.value)
                         then now() else records.achieved_at end;
end;
$$;
revoke all on function jiadong_private.submit_record(text,integer) from public, anon, authenticated;
grant usage on schema jiadong_private to authenticated;
grant execute on function jiadong_private.submit_record(text,integer) to authenticated;
create function public.submit_jiadong_record(game_code text, result integer) returns void
language sql security invoker set search_path = ''
as $$ select jiadong_private.submit_record(game_code,result); $$;
revoke all on function public.submit_jiadong_record(text,integer) from public, anon;
grant execute on function public.submit_jiadong_record(text,integer) to authenticated;
