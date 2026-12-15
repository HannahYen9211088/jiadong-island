-- 景點照片打卡（v0.5.0 起；v0.7.0 取消定位檢查；v0.8.0 加拼貼作品）
-- 在 multiplayer.sql 之後執行。可以重複執行：已存在的設定會被更新，不會重複建立。
-- 執行方式：GitHub Actions「套用 Supabase 打卡設定」，或貼到 Supabase SQL Editor。
-- 照片放在私人 bucket，玩家只能讀寫自己的「玩家 ID/」資料夾。
-- 打卡紀錄只能經由資料庫函式寫入；v0.7.0 起新版頁面用 submit_jiadong_photo，只檢查照片確實上傳過。
-- 不保存玩家的經緯度。

create schema if not exists jiadong_private;

create table if not exists jiadong_private.checkin_spots (
  landmark smallint primary key check (landmark between 0 and 6),
  name text not null,
  lat double precision not null,
  lng double precision not null,
  radius_m integer not null check (radius_m between 50 and 1000)
);
alter table jiadong_private.checkin_spots enable row level security;
grant select on jiadong_private.checkin_spots to service_role;

-- 與 checkin.js 的 checkinSpots 保持一致；到現場校正後兩邊一起改，再執行一次本檔。
insert into jiadong_private.checkin_spots (landmark, name, lat, lng, radius_m) values
  (0, '茄苳社區活動中心', 24.008643, 120.538877, 200),
  (1, '杏林宮',         24.008369, 120.540115, 200),
  (2, '福林宮',         24.012200, 120.539200, 400),
  (3, '劍門',           24.007778, 120.534417, 250),
  (4, '夫妻樹',         24.012200, 120.539200, 400),
  (5, '再發商店',       24.008000, 120.539800, 250),
  (6, '淑女祠',         24.013176, 120.537129, 200)
on conflict (landmark) do update
set name = excluded.name, lat = excluded.lat, lng = excluded.lng, radius_m = excluded.radius_m;

create table if not exists public.jiadong_checkins (
  player_id uuid not null references auth.users(id) on delete cascade,
  landmark smallint not null check (landmark between 0 and 6),
  photo_path text not null check (char_length(photo_path) <= 200),
  distance_m integer not null check (distance_m >= 0),
  accuracy_m integer not null check (accuracy_m between 0 and 150),
  checked_at timestamptz not null default now(),
  primary key (player_id, landmark)
);
alter table public.jiadong_checkins enable row level security;
revoke all on public.jiadong_checkins from anon, authenticated;
grant select on public.jiadong_checkins to authenticated;
drop policy if exists own_checkin_select on public.jiadong_checkins;
create policy own_checkin_select on public.jiadong_checkins for select to authenticated
  using ((select auth.uid()) = player_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jiadong-checkins', 'jiadong-checkins', false, 2097152, array['image/jpeg'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists jiadong_checkin_photo_insert on storage.objects;
drop policy if exists jiadong_checkin_photo_select on storage.objects;
drop policy if exists jiadong_checkin_photo_delete on storage.objects;
create policy jiadong_checkin_photo_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'jiadong-checkins' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy jiadong_checkin_photo_select on storage.objects for select to authenticated
  using (bucket_id = 'jiadong-checkins' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy jiadong_checkin_photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'jiadong-checkins' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function jiadong_private.submit_checkin(spot integer, lat double precision, lng double precision, accuracy double precision, photo text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  target jiadong_private.checkin_spots;
  meters double precision;
begin
  if account_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into target from jiadong_private.checkin_spots where landmark = spot;
  if not found then raise exception 'Unknown landmark'; end if;
  if lat is null or lng is null or lat not between -90 and 90 or lng not between -180 and 180 then
    raise exception 'Invalid location';
  end if;
  if accuracy is null or accuracy < 0 or accuracy > 150 then raise exception 'Location not precise enough'; end if;
  if photo is null or split_part(photo, '/', 1) <> account_id::text or not exists (
    select 1 from storage.objects where bucket_id = 'jiadong-checkins' and name = photo
  ) then
    raise exception 'Photo required';
  end if;
  meters := 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat - target.lat) / 2), 2)
    + cos(radians(target.lat)) * cos(radians(lat)) * power(sin(radians(lng - target.lng) / 2), 2)
  ));
  if meters - least(accuracy, 50) > target.radius_m then
    raise exception 'Too far from landmark' using errcode = '22023';
  end if;
  insert into public.jiadong_checkins as checkins (player_id, landmark, photo_path, distance_m, accuracy_m)
  values (account_id, spot, photo, round(meters), round(accuracy))
  on conflict (player_id, landmark) do update
  set photo_path = excluded.photo_path,
      distance_m = excluded.distance_m,
      accuracy_m = excluded.accuracy_m,
      checked_at = now();
  return round(meters)::integer;
end;
$$;
revoke all on function jiadong_private.submit_checkin(integer, double precision, double precision, double precision, text) from public, anon, authenticated;
grant usage on schema jiadong_private to authenticated;
grant execute on function jiadong_private.submit_checkin(integer, double precision, double precision, double precision, text) to authenticated;

create or replace function public.submit_jiadong_checkin(spot integer, lat double precision, lng double precision, accuracy double precision, photo text)
returns integer
language sql security invoker set search_path = ''
as $$ select jiadong_private.submit_checkin(spot, lat, lng, accuracy, photo); $$;
revoke all on function public.submit_jiadong_checkin(integer, double precision, double precision, double precision, text) from public, anon;
grant execute on function public.submit_jiadong_checkin(integer, double precision, double precision, double precision, text) to authenticated;

-- v0.6.0 同步到 Notion：記錄每筆打卡寫進哪一頁、同步的是哪張照片。
-- notion_photo_path 和 photo_path 不同，就代表這筆還沒同步（或玩家重拍了）。
alter table public.jiadong_checkins
  add column if not exists notion_page_id text,
  add column if not exists notion_photo_path text,
  add column if not exists notion_claimed_at timestamptz;

-- 只給 Edge Function（service_role）用：領取待同步的打卡，2 分鐘內不會被重複領取，避免同一張照片寫兩次。
create or replace function public.jiadong_claim_notion_sync(account uuid, spot integer default null)
returns setof public.jiadong_checkins
language sql set search_path = ''
as $$
  update public.jiadong_checkins as c
     set notion_claimed_at = now()
   where c.player_id = account
     and (spot is null or c.landmark = spot)
     and c.notion_photo_path is distinct from c.photo_path
     and (c.notion_claimed_at is null or c.notion_claimed_at < now() - interval '2 minutes')
  returning c.*;
$$;
revoke all on function public.jiadong_claim_notion_sync(uuid, integer) from public, anon, authenticated;
grant execute on function public.jiadong_claim_notion_sync(uuid, integer) to service_role;

-- v0.7.0 取消定位：只要上傳照片就算完成景點任務，照片可以事後再傳。
-- 距離與定位誤差改為可空白；舊的 submit_jiadong_checkin 保留給還沒更新的頁面，新版改用 submit_jiadong_photo。
alter table public.jiadong_checkins
  alter column distance_m drop not null,
  alter column accuracy_m drop not null;

create or replace function jiadong_private.submit_photo(spot integer, photo text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if spot is null or spot not between 0 and 6 then raise exception 'Unknown landmark'; end if;
  if photo is null or split_part(photo, '/', 1) <> account_id::text or not exists (
    select 1 from storage.objects where bucket_id = 'jiadong-checkins' and name = photo
  ) then
    raise exception 'Photo required';
  end if;
  insert into public.jiadong_checkins as checkins (player_id, landmark, photo_path, distance_m, accuracy_m)
  values (account_id, spot, photo, null, null)
  on conflict (player_id, landmark) do update
  set photo_path = excluded.photo_path,
      distance_m = null,
      accuracy_m = null,
      checked_at = now();
end;
$$;
revoke all on function jiadong_private.submit_photo(integer, text) from public, anon, authenticated;
grant execute on function jiadong_private.submit_photo(integer, text) to authenticated;

create or replace function public.submit_jiadong_photo(spot integer, photo text)
returns void
language sql security invoker set search_path = ''
as $$ select jiadong_private.submit_photo(spot, photo); $$;
revoke all on function public.submit_jiadong_photo(integer, text) from public, anon;
grant execute on function public.submit_jiadong_photo(integer, text) to authenticated;

-- v0.8.0 拼貼作品：玩家把自己的景點照片排進四格版型，一人一件，可選擇分享到「大家的作品」。
-- 作品圖放在同一個私人 bucket 的「玩家 ID/collage-時間.jpg」；分享的作品其他登入玩家才讀得到。
create table if not exists public.jiadong_collages (
  player_id uuid primary key references auth.users(id) on delete cascade,
  image_path text not null check (char_length(image_path) <= 200),
  spots smallint[] not null default '{}',
  layout jsonb not null default '{}'::jsonb check (octet_length(layout::text) <= 4000),
  shared boolean not null default false,
  updated_at timestamptz not null default now(),
  notion_page_id text,
  notion_synced_at timestamptz,
  notion_claimed_at timestamptz
);
alter table public.jiadong_collages enable row level security;
revoke all on public.jiadong_collages from anon, authenticated;
grant select on public.jiadong_collages to authenticated;
drop policy if exists own_collage_select on public.jiadong_collages;
create policy own_collage_select on public.jiadong_collages for select to authenticated
  using ((select auth.uid()) = player_id);

create or replace function jiadong_private.save_collage(photo text, spot_list integer[], arrangement jsonb, share boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if photo is null or split_part(photo, '/', 1) <> account_id::text or not exists (
    select 1 from storage.objects where bucket_id = 'jiadong-checkins' and name = photo
  ) then
    raise exception 'Image required';
  end if;
  if spot_list is null or cardinality(spot_list) > 4
     or exists (select 1 from unnest(spot_list) as s where s is null or s not between 0 and 6) then
    raise exception 'Invalid spots';
  end if;
  if arrangement is null or octet_length(arrangement::text) > 4000 then raise exception 'Invalid layout'; end if;
  insert into public.jiadong_collages as c (player_id, image_path, spots, layout, shared, updated_at)
  values (account_id, photo, spot_list::smallint[], arrangement, coalesce(share, false), now())
  on conflict (player_id) do update
  set image_path = excluded.image_path,
      spots = excluded.spots,
      layout = excluded.layout,
      shared = excluded.shared,
      updated_at = now();
end;
$$;
revoke all on function jiadong_private.save_collage(text, integer[], jsonb, boolean) from public, anon, authenticated;
grant execute on function jiadong_private.save_collage(text, integer[], jsonb, boolean) to authenticated;

create or replace function public.save_jiadong_collage(photo text, spot_list integer[], arrangement jsonb, share boolean)
returns void
language sql security invoker set search_path = ''
as $$ select jiadong_private.save_collage(photo, spot_list, arrangement, share); $$;
revoke all on function public.save_jiadong_collage(text, integer[], jsonb, boolean) from public, anon;
grant execute on function public.save_jiadong_collage(text, integer[], jsonb, boolean) to authenticated;

-- 作品牆：分享的作品加上自己的作品，附綽號，新的在前。
create or replace function jiadong_private.list_collages(max_rows integer)
returns table (nickname text, image_path text, spots smallint[], updated_at timestamptz, mine boolean, shared boolean)
language sql stable security definer set search_path = ''
as $$
  select coalesce(ch.nickname, '旅人'), c.image_path, c.spots, c.updated_at, c.player_id = auth.uid(), c.shared
    from public.jiadong_collages c
    left join public.jiadong_characters ch on ch.player_id = c.player_id
   where auth.uid() is not null and (c.shared or c.player_id = auth.uid())
   order by c.updated_at desc
   limit least(greatest(coalesce(max_rows, 60), 1), 120);
$$;
revoke all on function jiadong_private.list_collages(integer) from public, anon, authenticated;
grant execute on function jiadong_private.list_collages(integer) to authenticated;

create or replace function public.list_jiadong_collages(max_rows integer default 60)
returns table (nickname text, image_path text, spots smallint[], updated_at timestamptz, mine boolean, shared boolean)
language sql stable security invoker set search_path = ''
as $$ select * from jiadong_private.list_collages(max_rows); $$;
revoke all on function public.list_jiadong_collages(integer) from public, anon;
grant execute on function public.list_jiadong_collages(integer) to authenticated;

-- 分享中的作品圖，其他登入玩家可以讀取（產生短效網址）；沒分享的仍只有本人讀得到。
create or replace function jiadong_private.collage_is_shared(path text)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.jiadong_collages where image_path = path and shared); $$;
revoke all on function jiadong_private.collage_is_shared(text) from public, anon, authenticated;
grant execute on function jiadong_private.collage_is_shared(text) to authenticated;

drop policy if exists jiadong_collage_shared_select on storage.objects;
create policy jiadong_collage_shared_select on storage.objects for select to authenticated
  using (bucket_id = 'jiadong-checkins' and name like '%/collage-%' and jiadong_private.collage_is_shared(name));

-- 只給 Edge Function（service_role）用：領取這個玩家尚未備份到 Notion 的作品。
create or replace function public.jiadong_claim_collage_sync(account uuid)
returns setof public.jiadong_collages
language sql set search_path = ''
as $$
  update public.jiadong_collages as c
     set notion_claimed_at = now()
   where c.player_id = account
     and (c.notion_synced_at is null or c.notion_synced_at < c.updated_at)
     and (c.notion_claimed_at is null or c.notion_claimed_at < now() - interval '2 minutes')
  returning c.*;
$$;
revoke all on function public.jiadong_claim_collage_sync(uuid) from public, anon, authenticated;
grant execute on function public.jiadong_claim_collage_sync(uuid) to service_role;

-- v0.9.0 照片牆：玩家自己決定要不要把景點照片放上照片牆（預設不放）；拼貼作品沿用「分享」勾選。
-- 照片牆只列出有分享的照片與作品，登入的玩家才看得到。
create table if not exists public.jiadong_photo_wall (
  player_id uuid primary key references auth.users(id) on delete cascade,
  shared boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.jiadong_photo_wall enable row level security;
revoke all on public.jiadong_photo_wall from anon, authenticated;
grant select on public.jiadong_photo_wall to authenticated;
drop policy if exists own_photo_wall_select on public.jiadong_photo_wall;
create policy own_photo_wall_select on public.jiadong_photo_wall for select to authenticated
  using ((select auth.uid()) = player_id);

create index if not exists jiadong_checkins_photo_path_idx on public.jiadong_checkins (photo_path);

create or replace function jiadong_private.set_photo_wall(share boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  insert into public.jiadong_photo_wall as w (player_id, shared, updated_at)
  values (account_id, coalesce(share, false), now())
  on conflict (player_id) do update set shared = excluded.shared, updated_at = now();
end;
$$;
revoke all on function jiadong_private.set_photo_wall(boolean) from public, anon, authenticated;
grant execute on function jiadong_private.set_photo_wall(boolean) to authenticated;

create or replace function public.set_jiadong_photo_wall(share boolean)
returns void
language sql security invoker set search_path = ''
as $$ select jiadong_private.set_photo_wall(share); $$;
revoke all on function public.set_jiadong_photo_wall(boolean) from public, anon;
grant execute on function public.set_jiadong_photo_wall(boolean) to authenticated;

-- 照片牆內容：分享中的景點照片（kind = photo）與拼貼作品（kind = collage），新的在前。
create or replace function jiadong_private.list_wall(max_rows integer)
returns table (kind text, nickname text, landmark smallint, image_path text, updated_at timestamptz, mine boolean)
language sql stable security definer set search_path = ''
as $$
  select * from (
    select 'photo'::text, coalesce(ch.nickname, '旅人'), c.landmark, c.photo_path, c.checked_at, c.player_id = auth.uid()
      from public.jiadong_checkins c
      join public.jiadong_photo_wall w on w.player_id = c.player_id and w.shared
      left join public.jiadong_characters ch on ch.player_id = c.player_id
     where auth.uid() is not null
    union all
    select 'collage'::text, coalesce(ch.nickname, '旅人'), null::smallint, g.image_path, g.updated_at, g.player_id = auth.uid()
      from public.jiadong_collages g
      left join public.jiadong_characters ch on ch.player_id = g.player_id
     where auth.uid() is not null and g.shared
  ) as wall (kind, nickname, landmark, image_path, updated_at, mine)
  order by updated_at desc
  limit least(greatest(coalesce(max_rows, 300), 1), 600);
$$;
revoke all on function jiadong_private.list_wall(integer) from public, anon, authenticated;
grant execute on function jiadong_private.list_wall(integer) to authenticated;

create or replace function public.list_jiadong_wall(max_rows integer default 300)
returns table (kind text, nickname text, landmark smallint, image_path text, updated_at timestamptz, mine boolean)
language sql stable security invoker set search_path = ''
as $$ select * from jiadong_private.list_wall(max_rows); $$;
revoke all on function public.list_jiadong_wall(integer) from public, anon;
grant execute on function public.list_jiadong_wall(integer) to authenticated;

-- 放上照片牆的景點照片，其他登入玩家可以讀取（產生短效網址）；沒放的仍只有本人讀得到。
create or replace function jiadong_private.photo_on_wall(path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.jiadong_checkins c
      join public.jiadong_photo_wall w on w.player_id = c.player_id and w.shared
     where c.photo_path = path
  );
$$;
revoke all on function jiadong_private.photo_on_wall(text) from public, anon, authenticated;
grant execute on function jiadong_private.photo_on_wall(text) to authenticated;

drop policy if exists jiadong_wall_photo_select on storage.objects;
create policy jiadong_wall_photo_select on storage.objects for select to authenticated
  using (bucket_id = 'jiadong-checkins' and name not like '%/collage-%' and jiadong_private.photo_on_wall(name));

-- 執行結果檢查：六項都應該是 true。
select
  exists (select 1 from storage.buckets where id = 'jiadong-checkins') as bucket_ready,
  (select is_nullable = 'YES' from information_schema.columns
    where table_schema = 'public' and table_name = 'jiadong_checkins' and column_name = 'distance_m') as gps_optional,
  to_regprocedure('public.submit_jiadong_photo(integer,text)') is not null as function_ready,
  to_regprocedure('public.jiadong_claim_notion_sync(uuid,integer)') is not null as notion_sync_ready,
  to_regprocedure('public.save_jiadong_collage(text,integer[],jsonb,boolean)') is not null
    and to_regprocedure('public.jiadong_claim_collage_sync(uuid)') is not null as collage_ready,
  to_regprocedure('public.set_jiadong_photo_wall(boolean)') is not null
    and to_regprocedure('public.list_jiadong_wall(integer)') is not null as wall_ready;
