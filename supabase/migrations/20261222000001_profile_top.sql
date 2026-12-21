-- Profile Top: ordered pick among favorites (profiles.visibility.top = { size, ids }),
-- any number of favorites, full lists page by page (« Tout voir »).

-- 1. Data: a « top » block for every profile, right before « favorite » (same visibility).
update public.profiles p
set visibility = jsonb_set(p.visibility, '{blocks}', (
  select coalesce(jsonb_agg(z.e order by z.ord), '[]'::jsonb) from (
    select t.b as e, t.o * 2 as ord
    from jsonb_array_elements(p.visibility -> 'blocks') with ordinality t(b, o)
    union all
    select jsonb_build_object('id', 'top', 'visible', coalesce(
             (select (b ->> 'visible')::boolean from jsonb_array_elements(p.visibility -> 'blocks') b where b ->> 'id' = 'favorite' limit 1), true)),
           coalesce((select t.o * 2 - 1 from jsonb_array_elements(p.visibility -> 'blocks') with ordinality t(b, o) where t.b ->> 'id' = 'favorite' limit 1), 3)
  ) z))
where not exists (select 1 from jsonb_array_elements(p.visibility -> 'blocks') b where b ->> 'id' = 'top');

-- The current single favorite becomes #1 of a Top 10.
update public.profiles p
set visibility = p.visibility || jsonb_build_object('top', jsonb_build_object('size', 10, 'ids', jsonb_build_array(f.anime_id)))
from (
  select distinct on (user_id) user_id, anime_id
  from public.watchlist_entries
  where favorite and deleted_at is null
  order by user_id, updated_at desc
) f
where f.user_id = p.id and p.visibility -> 'top' is null;

alter table public.profiles add constraint visibility_top_object
  check (visibility -> 'top' is null or jsonb_typeof(visibility -> 'top') = 'object');

alter table public.profiles alter column visibility set default
  '{"blocks":[{"id":"stats","visible":true},{"id":"top","visible":true},{"id":"favorite","visible":true},{"id":"watching","visible":true},{"id":"completed","visible":true},{"id":"top_rated","visible":true},{"id":"episode_ratings","visible":true},{"id":"planned","visible":false}]}'::jsonb;

-- 2. Helpers (internal: not callable through the API).
create or replace function public.profile_top_size(vis jsonb)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when vis -> 'top' ->> 'size' in ('3', '5', '10', '50', '100') then (vis -> 'top' ->> 'size')::int else 10 end;
$$;

create or replace function public.profile_top_ids(vis jsonb)
returns int[]
language sql
immutable
set search_path = ''
as $$
  select coalesce((
    select (array_agg(e::int order by o))[1:public.profile_top_size(vis)]
    from jsonb_array_elements_text(case when jsonb_typeof(vis -> 'top' -> 'ids') = 'array' then vis -> 'top' -> 'ids' else '[]'::jsonb end) with ordinality t(e, o)
    where e ~ '^-?[0-9]{1,9}$'
  ), '{}'::int[]);
$$;

-- One list of a profile, already ordered. Runs with the caller's rights: only called from the security definer RPCs below.
create or replace function public.profile_list_items(uid uuid, list text, top_ids int[], skip int, lim int)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  res jsonb;
begin
  top_ids := coalesce(top_ids, '{}'::int[]);
  if list = 'top' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into res from (
      select w.anime_id, w.title, w.cover, w.color, w.list_status, w.rating,
             w.completed_on_sakura_at is not null as completed_on_sakura
      from public.watchlist_entries w
      where w.user_id = uid and w.deleted_at is null and w.favorite and w.anime_id = any(top_ids)
      order by array_position(top_ids, w.anime_id) offset skip limit lim) x;
  elsif list = 'favorite' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into res from (
      select w.anime_id, w.title, w.cover, w.color, w.list_status, w.rating,
             w.completed_on_sakura_at is not null as completed_on_sakura
      from public.watchlist_entries w
      where w.user_id = uid and w.deleted_at is null and w.favorite and not (w.anime_id = any(top_ids))
      order by w.updated_at desc, w.anime_id offset skip limit lim) x;
  elsif list = 'top_rated' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into res from (
      select w.anime_id, w.title, w.cover, w.color, w.list_status, w.rating,
             w.completed_on_sakura_at is not null as completed_on_sakura
      from public.watchlist_entries w
      where w.user_id = uid and w.deleted_at is null and w.rating is not null
      order by w.rating desc, w.updated_at desc, w.anime_id offset skip limit lim) x;
  elsif list = 'episode_ratings' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into res from (
      select r.anime_id, r.season, r.episode, r.rating,
             coalesce(w.title, h.title) as title, coalesce(w.cover, h.cover) as cover, coalesce(w.color, h.color) as color
      from public.episode_ratings r
      left join public.watchlist_entries w on w.user_id = r.user_id and w.anime_id = r.anime_id
      left join public.history_entries h on h.user_id = r.user_id and h.anime_id = r.anime_id
      where r.user_id = uid and r.deleted_at is null and r.rating is not null
      order by r.updated_at desc, r.anime_id, r.season, r.episode offset skip limit lim) x;
  elsif list = 'watching' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into res from (
      select w.anime_id, w.title, w.cover, w.color, w.list_status, w.rating,
             h.episode_number as episode, h.season,
             w.completed_on_sakura_at is not null as completed_on_sakura
      from public.watchlist_entries w
      left join public.history_entries h on h.user_id = w.user_id and h.anime_id = w.anime_id and h.deleted_at is null
      where w.user_id = uid and w.deleted_at is null and w.list_status = 'watching'
      order by w.updated_at desc, w.anime_id offset skip limit lim) x;
  elsif list in ('completed', 'planned') then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into res from (
      select w.anime_id, w.title, w.cover, w.color, w.list_status, w.rating,
             w.completed_on_sakura_at is not null as completed_on_sakura
      from public.watchlist_entries w
      where w.user_id = uid and w.deleted_at is null and w.list_status = list
      order by w.updated_at desc, w.anime_id offset skip limit lim) x;
  end if;
  return res;
end;
$$;

revoke all on function public.profile_top_size(jsonb) from public, anon, authenticated;
revoke all on function public.profile_top_ids(jsonb) from public, anon, authenticated;
revoke all on function public.profile_list_items(uuid, text, int[], int, int) from public, anon, authenticated;

-- 3. get_public_profile: « top » block (podium: first 3 + size), « favorite » = favorites outside the top.
create or replace function public.get_public_profile(name text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles%rowtype;
  is_owner boolean;
  blk jsonb;
  out_blocks jsonb := '[]'::jsonb;
  content jsonb;
  ban jsonb;
  top_ids int[];
  bid text;
begin
  select * into p from public.profiles where username = name;
  if not found then
    return null;
  end if;
  -- auth.uid() is NULL for visitors: without coalesce, NOT is_owner would be NULL and leak private data.
  is_owner := coalesce(p.id = auth.uid(), false);
  if not p.is_public and not is_owner then
    return null;
  end if;
  top_ids := public.profile_top_ids(p.visibility);

  for blk in select * from jsonb_array_elements(coalesce(p.visibility -> 'blocks', '[]'::jsonb)) loop
    -- The owner gets every block (edit mode needs them); visitors only visible ones.
    if not is_owner and coalesce((blk ->> 'visible')::boolean, false) is not true then
      continue;
    end if;
    bid := blk ->> 'id';
    if bid = 'stats' then
      select jsonb_build_object(
          'completed', count(*) filter (where w.list_status = 'completed'),
          'watching', count(*) filter (where w.list_status = 'watching'),
          'avg_rating', round(avg(w.rating)::numeric, 1),
          'hours', (select round(coalesce(sum(e.time), 0)::numeric / 3600) from public.episode_progress e where e.user_id = p.id)
        ) into content
        from public.watchlist_entries w where w.user_id = p.id and w.deleted_at is null;
      out_blocks := out_blocks || jsonb_build_array(jsonb_build_object(
        'id', bid, 'visible', coalesce((blk ->> 'visible')::boolean, false), 'stats', content));
    elsif bid = 'top' then
      out_blocks := out_blocks || jsonb_build_array(jsonb_build_object(
        'id', bid, 'visible', coalesce((blk ->> 'visible')::boolean, false),
        'size', public.profile_top_size(p.visibility),
        'items', public.profile_list_items(p.id, 'top', top_ids, 0, 3)));
    elsif bid in ('favorite', 'watching', 'completed', 'top_rated', 'episode_ratings', 'planned') then
      out_blocks := out_blocks || jsonb_build_array(jsonb_build_object(
        'id', bid, 'visible', coalesce((blk ->> 'visible')::boolean, false),
        'items', public.profile_list_items(p.id, bid, top_ids, 0, 20)));
    end if;
  end loop;

  select jsonb_build_object('id', p.banner_id, 'url', u.banner_url, 'title', u.title)
    into ban
    from (select 1) one
    left join public.unlocked_banners u
      on u.user_id = p.id
     and u.anime_id = case when p.banner_id ~ '^anime:-?[0-9]{1,9}$' then substring(p.banner_id from 7)::int end;

  return jsonb_build_object(
    'username', p.username,
    'display_name', p.display_name,
    'avatar_url', p.avatar_url,
    'created_at', p.created_at,
    'is_public', p.is_public,
    'is_owner', is_owner,
    'banner', ban,
    'trophies', (
      select coalesce(jsonb_agg(jsonb_build_object('anime_id', t.anime_id, 'title', t.title, 'banner_url', t.banner_url) order by t.unlocked_at desc), '[]'::jsonb)
      from public.unlocked_banners t where t.user_id = p.id and t.is_trophy),
    'blocks', out_blocks
  );
end;
$$;

revoke all on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;

-- 4. get_profile_list: one whole list, page by page. Same privacy as the profile: private profile or
-- block hidden from visitors → null.
create or replace function public.get_profile_list(name text, list text, page_offset int default 0, page_size int default 60)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles%rowtype;
  is_owner boolean;
  shown boolean;
  lim int := least(greatest(coalesce(page_size, 60), 1), 100);
  skip int := greatest(coalesce(page_offset, 0), 0);
  items jsonb;
  more boolean := false;
begin
  if list is null or list not in ('top', 'favorite', 'watching', 'completed', 'top_rated', 'episode_ratings', 'planned') then
    return null;
  end if;
  select * into p from public.profiles where username = name;
  if not found then
    return null;
  end if;
  is_owner := coalesce(p.id = auth.uid(), false);
  if not p.is_public and not is_owner then
    return null;
  end if;
  if not is_owner then
    select coalesce((b ->> 'visible')::boolean, false) into shown
      from jsonb_array_elements(coalesce(p.visibility -> 'blocks', '[]'::jsonb)) b
      where b ->> 'id' = list limit 1;
    if shown is not true then
      return null;
    end if;
  end if;

  if list = 'top' then
    items := public.profile_list_items(p.id, 'top', public.profile_top_ids(p.visibility), 0, 100);
  else
    items := public.profile_list_items(p.id, list, public.profile_top_ids(p.visibility), skip, lim + 1);
    if jsonb_array_length(items) > lim then
      more := true;
      items := items - lim;
    end if;
  end if;

  return jsonb_build_object('items', items, 'has_more', more, 'size', public.profile_top_size(p.visibility));
end;
$$;

revoke all on function public.get_profile_list(text, text, int, int) from public;
grant execute on function public.get_profile_list(text, text, int, int) to anon, authenticated;
