-- JustFairy: Freunde, Feenzirkel, Wettbewerb und Handel.
-- Alle Tabellen liegen im Bereich "jf", der von aussen nicht erreichbar ist.
-- Der einzige Eingang ist die Funktion public.jf(op, token, args).
create schema jf;
revoke all on schema jf from public, anon, authenticated;

create table jf.players(id uuid primary key default gen_random_uuid(), hash bytea not null unique, code text not null unique, name text not null, lv int not null default 1,
  garden jsonb, seen timestamptz not null default now(), created timestamptz not null default now(), win timestamptz not null default now(), calls int not null default 0);
create table jf.signups(ip text not null, at timestamptz not null default now());
create index on jf.signups(ip, at);
create table jf.friends(a uuid not null references jf.players on delete cascade, b uuid not null references jf.players on delete cascade, ok boolean not null default false, at timestamptz not null default now(), primary key(a, b), check (a <> b));
create index on jf.friends(b);
create table jf.picks(who uuid not null references jf.players on delete cascade, own uuid not null references jf.players on delete cascade, day date not null, bed int not null, primary key(who, own, day, bed));
create index on jf.picks(own);
create index on jf.picks(day);
create table jf.inbox(id bigint generated always as identity primary key, player uuid not null references jf.players on delete cascade, d jsonb not null, at timestamptz not null default now());
create index on jf.inbox(player);
create table jf.goods(k text primary key, p int not null);
create table jf.offers(id bigint generated always as identity primary key, seller uuid not null references jf.players on delete cascade, ref uuid not null, k text not null references jf.goods, n int not null, c int not null, open boolean not null default true, at timestamptz not null default now(), unique(seller, ref));
create index on jf.offers(at) where open;
create index on jf.offers(k);
create table jf.circles(id bigint generated always as identity primary key, name text not null, emblem int not null default 0, open boolean not null default true, created timestamptz not null default now());
create unique index on jf.circles(lower(name));
create table jf.members(player uuid primary key references jf.players on delete cascade, circle bigint not null references jf.circles on delete cascade, role int not null default 0, at timestamptz not null default now());
create index on jf.members(circle);
create table jf.asks(player uuid not null references jf.players on delete cascade, circle bigint not null references jf.circles on delete cascade, primary key(player, circle));
create index on jf.asks(circle);
create table jf.tasks(id bigint generated always as identity primary key, player uuid not null references jf.players on delete cascade, w date not null, t text not null, n int not null, pts int not null, ready timestamptz not null default now(), done timestamptz);
create index on jf.tasks(player, w);
create table jf.scores(w date not null, player uuid not null references jf.players on delete cascade, circle bigint not null references jf.circles on delete cascade, pts int not null, primary key(w, player, circle));
create index on jf.scores(player);
create index on jf.scores(circle);
create table jf.weeks(w date primary key);
do $$ declare t text; begin for t in select tablename from pg_catalog.pg_tables where schemaname = 'jf' loop execute format('alter table jf.%I enable row level security', t); end loop; end $$;

create function jf.die(m text) returns void language plpgsql set search_path = '' as $$ begin raise exception '%', m using errcode = 'P0001'; end $$;
create function jf.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Berlin')::date $$;
create function jf.send(p uuid, d jsonb) returns void language sql set search_path = '' as $$ insert into jf.inbox(player, d) values (p, d) $$;
create function jf.good_name(n text) returns text language plpgsql set search_path = '' as $$
begin
  n := regexp_replace(btrim(coalesce(n, '')), ' +', ' ', 'g');
  if n !~ '^[A-Za-z0-9ÄÖÜäöüß ._-]{3,16}$' then perform jf.die('Der Name braucht 3 bis 16 Buchstaben oder Zahlen.'); end if;
  if lower(n) ~ '(hitler|nazi|fick|fotze|hure|nutte|wichs|arschl|schlampe|nigger|neger|porn|penis|fuck|bitch|cunt)' then perform jf.die('Bitte nimm einen anderen Namen.'); end if;
  return n;
end $$;
create function jf.are_friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$ select exists(select 1 from jf.friends where ok and ((a = x and b = y) or (a = y and b = x))) $$;

-- Zirkel verlassen; geht die Leitung, uebernimmt das naechste Mitglied, der letzte loest auf
create function jf.leave(p uuid) returns void language plpgsql set search_path = '' as $$
declare m jf.members; nx uuid;
begin
  select circle into m.circle from jf.members where player = p; if m.circle is null then return; end if;
  perform 1 from jf.circles where id = m.circle for update;
  delete from jf.members where player = p returning * into m; if m.player is null then return; end if;
  delete from jf.tasks where player = p and done is null;
  if m.role = 5 then
    select player into nx from jf.members where circle = m.circle order by role desc, at limit 1;
    if nx is null then delete from jf.circles where id = m.circle; else update jf.members set role = 5 where player = nx; end if;
  end if;
end $$;

-- Montag bis Samstag Wettbewerb, Sonntag Pause. Belohnungen verteilt der erste Aufruf danach.
create function jf.finish() returns void language plpgsql set search_path = '' as $$
declare lim date := date_trunc('week', jf.today())::date; x date;
begin
  if extract(isodow from jf.today()) <> 7 then lim := lim-7; end if;
  for x in select distinct s.w from jf.scores s where s.w <= lim and not exists(select 1 from jf.weeks k where k.w = s.w) order by 1 loop
    insert into jf.weeks values (x) on conflict do nothing; if not found then continue; end if;
    insert into jf.inbox(player, d)
      select r.player, jsonb_build_object('t', 'contest', 'rank', r.cr, 'top', r.pr = 1, 'pts', r.pts, 'dust', least(30, 3+r.pts/40)+case when r.pr = 1 then 15 else 0 end,
        'cc', least(40, 5+r.pts/25)+case r.cr when 1 then 15 when 2 then 10 when 3 then 5 else 0 end, 'mat', case when r.pr = 1 then 3 else 1 end)
      from (select s.player, s.pts, c.cr, row_number() over (partition by s.circle order by s.pts desc, s.player) pr
        from jf.scores s join (select circle, rank() over (order by sum(pts) desc) cr from jf.scores where w = x group by circle) c using (circle) where s.w = x and s.pts > 0) r;
  end loop;
end $$;

create function jf.fill_tasks(p jf.players, wk date) returns void language plpgsql set search_path = '' as $$
declare tier int := case when p.lv < 5 then 1 when p.lv < 15 then 2 else 3 end; r record;
begin
  while (select count(*) from jf.tasks where player = p.id and w = wk and done is null) < 3 loop
    select * into r from (values
      ('harvest', array[25,60,120], array[20,30,45], 1), ('plant', array[20,45,90], array[15,25,40], 1), ('serve', array[4,8,14], array[25,35,50], 1), ('earn', array[300,3000,15000], array[20,35,50], 1),
      ('craft', array[2,4,8], array[25,40,60], 5), ('collect', array[4,10,24], array[25,35,50], 5), ('pick', array[3,5,8], array[25,35,45], 1)) v(t, n, pts, lv)
      where v.lv <= p.lv and (v.t <> 'pick' or exists(select 1 from jf.friends f where f.ok and p.id in (f.a, f.b))) and not exists(select 1 from jf.tasks k where k.player = p.id and k.w = wk and k.done is null and k.t = v.t) order by random() limit 1;
    exit when r.t is null; insert into jf.tasks(player, w, t, n, pts) values (p.id, wk, r.t, r.n[tier], r.pts[tier]);
  end loop;
end $$;

create function jf.contest(p jf.players, cid bigint) returns jsonb language plpgsql set search_path = '' as $$
declare wk date := date_trunc('week', jf.today())::date; pause boolean := extract(isodow from jf.today()) = 7;
begin
  if not pause then perform jf.fill_tasks(p, wk); end if;
  return jsonb_build_object('pause', pause, 'ends', extract(epoch from ((wk+6)::timestamp at time zone 'Europe/Berlin'))*1000, 'starts', extract(epoch from ((wk+7)::timestamp at time zone 'Europe/Berlin'))*1000,
    'tasks', case when pause then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'n', n, 'pts', pts, 'ready', extract(epoch from ready)*1000) order by id) from jf.tasks where player = p.id and w = wk and done is null), '[]') end,
    'rank', coalesce((select jsonb_agg(to_jsonb(q) order by q.pts desc) from (select c.id, c.name, c.emblem, sum(s.pts)::int pts, c.id = cid mine from jf.scores s join jf.circles c on c.id = s.circle where s.w = wk group by c.id order by 4 desc limit 20) q), '[]'));
end $$;

create function jf.circle_view(p jf.players) returns jsonb language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare m jf.members; c jf.circles; wk date := date_trunc('week', jf.today())::date;
begin
  select * into m from jf.members where player = p.id;
  if m.player is null then return jsonb_build_object('list', coalesce((select jsonb_agg(to_jsonb(q)) from (select c.id, c.name, c.emblem, c.open, count(*)::int n, exists(select 1 from jf.asks a where a.circle = c.id and a.player = p.id) asked
    from jf.circles c join jf.members k on k.circle = c.id group by c.id having count(*) < 20 order by max(k.at) desc limit 30) q), '[]')); end if;
  select * into c from jf.circles where id = m.circle;
  return jsonb_build_object('me', p.id, 'id', c.id, 'name', c.name, 'emblem', c.emblem, 'open', c.open, 'role', m.role,
    'members', (select jsonb_agg(to_jsonb(q) order by q.role desc, q.pts desc) from (select y.id, y.name, y.lv, k.role, coalesce(s.pts, 0) pts, y.seen > now()-interval '3 minutes' as on from jf.members k join jf.players y on y.id = k.player left join jf.scores s on s.w = wk and s.player = y.id and s.circle = c.id where k.circle = c.id) q),
    'asks', case when m.role >= 4 then coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'name', y.name, 'lv', y.lv)) from jf.asks a join jf.players y on y.id = a.player where a.circle = c.id), '[]') else '[]'::jsonb end,
    'contest', jf.contest(p, c.id));
end $$;

create function jf.friend_view(p jf.players) returns jsonb language sql set search_path = '' as $$
  select jsonb_build_object('code', p.code, 'name', p.name,
    'list', coalesce((select jsonb_agg(to_jsonb(q) order by q.on desc, q.name) from (select y.id, y.name, y.lv, y.seen > now()-interval '3 minutes' as on, (select count(*) from jf.picks k where k.who = p.id and k.own = y.id and k.day = jf.today())::int picked
      from jf.friends f join jf.players y on y.id = case when f.a = p.id then f.b else f.a end where f.ok and p.id in (f.a, f.b)) q), '[]'),
    'in', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'name', y.name, 'lv', y.lv)) from jf.friends f join jf.players y on y.id = f.a where f.b = p.id and not f.ok), '[]'),
    'out', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'name', y.name, 'lv', y.lv)) from jf.friends f join jf.players y on y.id = f.b where f.a = p.id and not f.ok), '[]')) $$;

create function jf.market_view(p jf.players) returns jsonb language plpgsql set search_path = '' as $$
begin
  with x as (update jf.offers set open = false where id in (select id from jf.offers where open and at < now()-interval '3 days' order by at limit 50 for update skip locked) returning *)
    insert into jf.inbox(player, d) select seller, jsonb_build_object('t', 'back', 'k', k, 'n', n, 'old', true) from x;
  delete from jf.offers where not open and at < now()-interval '10 days';
  return jsonb_build_object('mine', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'k', k, 'n', n, 'c', c) order by id) from jf.offers where seller = p.id and open), '[]'),
    'list', coalesce((select jsonb_agg(to_jsonb(q)) from (select o.id, o.k, o.n, o.c, y.name, jf.are_friends(p.id, y.id) fr from jf.offers o join jf.players y on y.id = o.seller where o.open and o.seller <> p.id order by 6 desc, o.at desc limit 60) q), '[]'));
end $$;

create function public.jf(p_op text, p_token text, p_args jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me jf.players; o jf.players; m jf.members; k jf.members; c jf.circles; f jf.offers; t jf.tasks; g jsonb; b jsonb; h bytea; addr text; s text; i int; price int; wk date := date_trunc('week', jf.today())::date; tid uuid;
begin
  if p_token is null or length(p_token) not between 40 and 100 or octet_length(p_args::text) > 60000 then perform jf.die('Anfrage ungültig.'); end if;
  h := sha256(convert_to(p_token, 'UTF8'));
  if p_op = 'join' then
    s := jf.good_name(p_args->>'name');
    if not exists(select 1 from jf.players where hash = h) then
      g := nullif(current_setting('request.headers', true), '')::jsonb; addr := md5('jf'||coalesce(g->>'cf-connecting-ip', g->>'x-forwarded-for', ''));
      delete from jf.signups where at < now()-interval '1 day';
      if (select count(*) from jf.signups where ip = addr and at > now()-interval '1 hour') >= 10 then perform jf.die('Gerade zu viele Anmeldungen. Versuche es später noch einmal.'); end if;
      insert into jf.signups(ip) values (addr);
      insert into jf.players(hash, code, name) values (h, upper(substr(md5(gen_random_uuid()::text), 1, 8)), s) on conflict (hash) do nothing;
    end if;
  end if;
  update jf.players set calls = case when win < now()-interval '1 minute' then 1 else calls+1 end, win = case when win < now()-interval '1 minute' then now() else win end, seen = now() where hash = h returning * into me;
  if me.id is null then perform jf.die('NOACCOUNT'); end if;
  if me.calls > 90 then perform jf.die('Nicht so schnell! Warte einen Moment.'); end if;
  if p_args ? 'id' and p_args->>'id' ~ '^[0-9a-f-]{36}$' then tid := (p_args->>'id')::uuid; end if;

  if p_op in ('join', 'sync') then
    perform jf.finish();
    if p_op = 'sync' then
      g := p_args->'garden'; if jsonb_typeof(g) = 'object' and jsonb_typeof(g->'i') = 'array' and jsonb_typeof(g->'l') = 'array' then update jf.players set garden = g where id = me.id; end if;
      update jf.players set lv = least(100, greatest(1, coalesce((p_args->>'lv')::int, 1))) where id = me.id;
      if jsonb_typeof(p_args->'ack') = 'array' then delete from jf.inbox where player = me.id and id in (select x::bigint from jsonb_array_elements_text(p_args->'ack') x where x ~ '^[0-9]{1,15}$'); end if;
    end if;
    return jsonb_build_object('name', me.name, 'code', me.code, 'inbox', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'd', q.d) order by q.id) from (select * from jf.inbox where player = me.id order by id limit 50) q), '[]'),
      'asks', (select count(*) from jf.friends where b = me.id and not ok)+(select count(*) from jf.asks a join jf.members y on y.circle = a.circle and y.player = me.id and y.role >= 4), 'circle', (select circle from jf.members where player = me.id));
  elsif p_op = 'delete' then perform jf.leave(me.id); delete from jf.players where id = me.id; return '{}';
  elsif p_op = 'rename' then update jf.players set name = jf.good_name(p_args->>'name') where id = me.id returning * into me; return jf.friend_view(me);

  -- Freunde
  elsif p_op = 'friends' then return jf.friend_view(me);
  elsif p_op = 'fadd' then
    if tid is not null then select * into o from jf.players where id = tid; else select * into o from jf.players where code = upper(regexp_replace(coalesce(p_args->>'code', ''), '[^0-9A-Za-z]', '', 'g')); end if;
    if o.id is null then perform jf.die('Diesen Freundescode gibt es nicht.'); end if; if o.id = me.id then perform jf.die('Das ist dein eigener Code.'); end if;
    if jf.are_friends(me.id, o.id) then perform jf.die('Ihr seid schon befreundet.'); end if;
    if (select count(*) from jf.friends where a = me.id or b = me.id and ok) >= 50 or (select count(*) from jf.friends where b = o.id) >= 80 then perform jf.die('Mehr Freunde gehen nicht.'); end if;
    update jf.friends set ok = true where a = o.id and b = me.id; if not found then insert into jf.friends(a, b) values (me.id, o.id) on conflict do nothing; end if;
    return jf.friend_view(me);
  elsif p_op = 'fyes' then update jf.friends set ok = true where a = tid and b = me.id; return jf.friend_view(me);
  elsif p_op = 'fdel' then delete from jf.friends where (a = tid and b = me.id) or (a = me.id and b = tid); return jf.friend_view(me);
  elsif p_op in ('visit', 'pick') then
    select * into o from jf.players where id = tid;
    if o.id is null or o.id = me.id or not (jf.are_friends(me.id, o.id) or exists(select 1 from jf.members x join jf.members y using (circle) where x.player = me.id and y.player = o.id)) then perform jf.die('Du kannst nur Freunde und Zirkelmitglieder besuchen.'); end if;
    if o.garden is null then perform jf.die('Dieser Garten ist noch nicht online.'); end if;
    if p_op = 'pick' then
      i := (p_args->>'bed')::int; select x into b from jsonb_array_elements(o.garden->'i') x where jsonb_typeof(x) = 'array' and x->>0 like 'beet%' and x->>4 = i::text limit 1;
      s := b->>5; if s is null or not exists(select 1 from jf.goods where goods.k = s) or coalesce(b->>7, '') !~ '^[0-9]{1,15}$' or (b->>7)::bigint > extract(epoch from now())*1000 then perform jf.die('Hier blüht gerade nichts.'); end if;
      perform 1 from jf.players where id = me.id for update;
      if (select count(*) from jf.picks where who = me.id and own = o.id and day = jf.today()) >= 10 then perform jf.die('Mehr als 10 Blumen am Tag gehen hier nicht.'); end if;
      insert into jf.picks values (me.id, o.id, jf.today(), i) on conflict do nothing; if not found then perform jf.die('Hier hast du heute schon gepflückt.'); end if;
      delete from jf.picks where day < jf.today()-2;
      perform jf.send(me.id, jsonb_build_object('t', 'pick', 'k', s, 'n', 1, 'from', o.name)); perform jf.send(o.id, jsonb_build_object('t', 'gift', 'k', s, 'n', 1, 'from', me.name));
    end if;
    return jsonb_build_object('id', o.id, 'name', o.name, 'lv', o.lv, 'garden', case when p_op = 'visit' then o.garden end, 'picked', coalesce((select jsonb_agg(bed) from jf.picks where who = me.id and own = o.id and day = jf.today()), '[]'));

  -- Handel
  elsif p_op = 'market' then return jf.market_view(me);
  elsif p_op = 'offer' then
    if me.lv < 5 then perform jf.die('Handeln kannst du ab Stufe 5.'); end if;
    perform 1 from jf.players where id = me.id for update;
    if exists(select 1 from jf.offers where seller = me.id and ref = (p_args->>'ref')::uuid) then return jf.market_view(me); end if;
    s := p_args->>'k'; i := (p_args->>'n')::int; price := (p_args->>'c')::int;
    if (select count(*) from jf.offers where seller = me.id and open) >= 6 then perform jf.die('Du kannst 6 Angebote gleichzeitig haben.'); end if;
    if i is null or price is null or i not between 1 and 20 or not exists(select 1 from jf.goods x where x.k = s and price between floor(x.p*i*0.5) and ceil(x.p*i*3.0)) then perform jf.die('Dieses Angebot geht nicht.'); end if;
    insert into jf.offers(seller, ref, k, n, c) values (me.id, (p_args->>'ref')::uuid, s, i, price); return jf.market_view(me);
  elsif p_op in ('buy', 'withdraw') then
    if p_op = 'buy' and me.lv < 5 then perform jf.die('Handeln kannst du ab Stufe 5.'); end if;
    update jf.offers set open = false where id = (p_args->>'offer')::bigint and open and (seller = me.id) = (p_op = 'withdraw') returning * into f;
    if f.id is null then perform jf.die('Das Angebot ist schon weg.'); end if;
    if p_op = 'withdraw' then perform jf.send(me.id, jsonb_build_object('t', 'back', 'k', f.k, 'n', f.n));
    else perform jf.send(me.id, jsonb_build_object('t', 'buy', 'k', f.k, 'n', f.n, 'c', f.c)); perform jf.send(f.seller, jsonb_build_object('t', 'sold', 'k', f.k, 'n', f.n, 'c', f.c, 'from', me.name)); end if;
    return jf.market_view(me);

  -- Feenzirkel
  elsif p_op = 'circle' then perform jf.finish(); return jf.circle_view(me);
  elsif p_op = 'cnew' then
    s := jf.good_name(p_args->>'name'); if exists(select 1 from jf.members where player = me.id) then perform jf.die('Du bist schon in einem Zirkel.'); end if;
    if exists(select 1 from jf.circles where lower(name) = lower(s)) then perform jf.die('Diesen Zirkel gibt es schon.'); end if;
    insert into jf.circles(name, emblem) values (s, greatest(0, least(9, coalesce((p_args->>'emblem')::int, 0)))) returning * into c;
    insert into jf.members(player, circle, role) values (me.id, c.id, 5); delete from jf.asks where player = me.id; return jf.circle_view(me);
  elsif p_op = 'cjoin' then
    if exists(select 1 from jf.members where player = me.id) then perform jf.die('Du bist schon in einem Zirkel.'); end if;
    select * into c from jf.circles where id = (p_args->>'circle')::bigint for update; if c.id is null then perform jf.die('Diesen Zirkel gibt es nicht mehr.'); end if;
    if (select count(*) from jf.members where circle = c.id) >= 20 then perform jf.die('Dieser Zirkel ist voll.'); end if;
    if c.open then insert into jf.members(player, circle) values (me.id, c.id); delete from jf.asks where player = me.id; else insert into jf.asks values (me.id, c.id) on conflict do nothing; end if; return jf.circle_view(me);
  elsif p_op = 'cleave' then perform jf.leave(me.id); return jf.circle_view(me);
  elsif p_op in ('cyes', 'cno', 'ckick', 'crole', 'copen', 'cend') then
    select * into m from jf.members where player = me.id; if m.player is null then perform jf.die('Du bist in keinem Zirkel.'); end if;
    perform 1 from jf.circles where id = m.circle for update; select * into m from jf.members where player = me.id;
    if m.player is null or m.role < 4 or (p_op in ('crole', 'copen', 'cend') and m.role < 5) then perform jf.die('Das darf nur die Leitung.'); end if;
    if p_op = 'cyes' then
      delete from jf.asks where player = tid and circle = m.circle; if not found then perform jf.die('Diese Anfrage gibt es nicht mehr.'); end if;
      if (select count(*) from jf.members where circle = m.circle) >= 20 then perform jf.die('Dein Zirkel ist voll.'); end if;
      insert into jf.members(player, circle) values (tid, m.circle) on conflict do nothing; delete from jf.asks where player = tid;
    elsif p_op = 'cno' then delete from jf.asks where player = tid and circle = m.circle;
    elsif p_op = 'copen' then update jf.circles set open = not open where id = m.circle;
    elsif p_op = 'cend' then delete from jf.tasks where done is null and player in (select player from jf.members where circle = m.circle); delete from jf.circles where id = m.circle;
    else
      select * into k from jf.members where player = tid and circle = m.circle; if k.player is null or k.player = me.id or k.role >= m.role then perform jf.die('Das geht nicht.'); end if;
      if p_op = 'ckick' then perform jf.leave(tid);
      else i := (p_args->>'role')::int; if i is null or i not between 0 and 5 then perform jf.die('Das geht nicht.'); end if;
        update jf.members set role = i where player = tid; if i = 5 then update jf.members set role = 4 where player = me.id; end if; end if;
    end if; return jf.circle_view(me);
  elsif p_op in ('tdone', 'tdel') then
    select * into m from jf.members where player = me.id; if m.player is null then perform jf.die('Du bist in keinem Zirkel.'); end if;
    if extract(isodow from jf.today()) = 7 then perform jf.die('Heute ist Pause. Morgen geht es weiter.'); end if;
    perform 1 from jf.players where id = me.id for update;
    select * into t from jf.tasks where id = (p_args->>'task')::bigint and player = me.id and w = wk and done is null; if t.id is null then return jf.circle_view(me); end if;
    if p_op = 'tdel' then
      delete from jf.tasks where id = t.id; perform jf.fill_tasks(me, wk); update jf.tasks set ready = now()+interval '15 minutes' where id = (select max(id) from jf.tasks where player = me.id and w = wk and done is null) and id > t.id;
    else
      if t.ready > now()-interval '30 seconds' then perform jf.die('So schnell geht das nicht.'); end if;
      if (select count(*) from jf.tasks where player = me.id and (done at time zone 'Europe/Berlin')::date = jf.today()) >= 12 then perform jf.die('Für heute hast du genug geschafft. Morgen geht es weiter.'); end if;
      update jf.tasks set done = now() where id = t.id; insert into jf.scores values (wk, me.id, m.circle, t.pts) on conflict (w, player, circle) do update set pts = jf.scores.pts+excluded.pts;
    end if; return jf.circle_view(me);
  end if;
  perform jf.die('Unbekannte Anfrage.'); return null;
end $$;
revoke all on function public.jf(text, text, jsonb) from public;
grant execute on function public.jf(text, text, jsonb) to anon, authenticated;
revoke all on all functions in schema jf from public, anon, authenticated;

-- Richtpreise aus js/data.js (fuer erlaubte Preise im Handel)
insert into jf.goods values ('feengloeckchen',4),('mondtauveilchen',8),('sternenmohn',12),('perlenrose',20),('wolkentulpe',33),('glimmerkrokus',50),('nebelhyazinthe',76),('sonnenstaubdahlie',106),('silberorchidee',149),('regenbogenpaeonie',215),('morgentaulilie',238),('elfenschleier',262),('gluehwuermchenglocke',286),('zauberkamelie',310),('abendrotanemone',335),('fluesterwisterie',360),('kristalllotus',385),('honigmondiris',411),('traumfaengerakelei',437),('polarlichtrittersporn',463),('feuervogelstrelitzie',490),('nachtigallenrose',517),('sternschnuppenfreesie',544),('aurorabluete',572),('wunschbrunnenlavendel',600),('drachenfeuermohn',628),('mondsilberjasmin',657),('zwielichthortensie',686),('sommernachtstraum',715),('feenkronenorchidee',745),('honigherzrose',775),('moosfeenglocke',805),('rosenquarzlilie',836),('mondsichelorchidee',867),('aetheria',900),('mondtraene',900),('sternenherz',900),('seelenschimmer',900),('kristallia',900),('elysara',900),('zeitbluete',900),('emberia',2200),('florielle',2200),('solaris',2200),('melodia',2200),('hexalia',2200),('neralia',2200),('honig',30),('bienenwachs',40),('sternenei',50),('wolkenwolle',110),('leuchtstaub',220),('feenseide',450),('mondmilch',600),('einhornhaar',1500),('lesezeichen',45),('grusskarte',80),('bluetenbild',230),('bluetenpuder',120),('duftsaeckchen',405),('traumpuder',2375),('fensterbild',1020),('schleierstrauss',1155),('kranz',1170),('girlande',1720),('brautstrauss',4160),('honigkerze',350),('wisterienkerze',1230),('laterne',2075),('kerzenkrone',8455),('duftoel',2115),('parfuem',2700),('rosenwasser',5495),('auroratee',2570),('lotustee',2450),('toertchen',2770),('pralinen',6925),('umhang',3690),('kleid',4515),('kissen',950),('schleier',5460),('herbarium',3765);
-- Waren aus Obstgarten, Angelsee, Mine, Bäckerei, Saftbar und Schmiede
insert into jf.goods values ('zauberbeere',45),('regenbogenapfel',80),('sternkirsche',130),('mondpflaume',190),('goldfisch',110),('mondkarpfen',160),('regenbogenforelle',240),('seestern',350),('silbererz',90),('golderz',160),('amethyst',240),('feenbrot',45),('beerenmuffin',200),('apfeltasche',270),('fischpastete',310),('kirschkuchen',600),('beerensmoothie',290),('apfelsaft',330),('kirschlimo',520),('obstsalat',420),('pflaumenmus',780),('silberbarren',360),('silberring',780),('goldbarren',620),('brosche',1250),('edelstein',630),('halskette',1750),('zauberspiegel',1750),('kroenchen',2500) on conflict (k) do update set p = excluded.p;
