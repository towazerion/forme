-- Forme · schéma Supabase : comptes, amis, fil, défis, guildes.
-- À coller dans Supabase › SQL Editor › New query, puis « Run ». Rejouable sans risque (rien n'est effacé).
--
-- Principe de sécurité :
--   · LIRE : chacun ne voit que ce que les règles (RLS) lui permettent : lui-même, ses amis, les membres de ses guildes
--     et de ses défis. Personne ne peut parcourir la liste des inscrits.
--   · ÉCRIRE : jamais directement dans les tables. Tout passe par des fonctions (« rpc ») qui vérifient qui appelle,
--     bornent les valeurs et limitent les abus.
--   · Ce qui est envoyé : un prénom, un code ami, des totaux (rang, séances, tonnage…), des lignes de fil courtes.
--     Jamais le détail des séances, le poids du corps, les repas, les mensurations ni les photos.

/* =========================================================
   Tables
   ========================================================= */

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20 and name !~ '[<>[:cntrl:]]'),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),        -- code ami (sans I, O, 0, 1)
  created_at timestamptz not null default now()
);

-- Résumé chiffré, le même que celui des liens « Mon résumé » (sans le prénom, qui est dans profiles).
create table if not exists public.summaries (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

-- a demande, b accepte. Une seule ligne par paire, quel que soit le sens.
create table if not exists public.friendships (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create unique index if not exists friendships_pair on public.friendships (least(a, b), greatest(a, b));
create index if not exists friendships_b on public.friendships (b);

-- Fil d'activité vu par les amis.
create table if not exists public.feed (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('session', 'cardio', 'record', 'badge', 'rank', 'challenge')),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 1000),
  created_at timestamptz not null default now()
);
create index if not exists feed_user_time on public.feed (user_id, created_at desc);

-- Défis : mêmes champs que dans l'app (js/social.js) : t type, g objectif, s début, e fin, n titre, x exercice.
create table if not exists public.challenges (
  id text primary key check (id ~ '^[a-z0-9]{4,20}$'),
  owner uuid references public.profiles (id) on delete set null,
  t text not null check (t in ('s', 'v', 'l', 'c')),
  g numeric not null check (g between 0.5 and 100000),
  s date not null,
  e date not null check (e >= s and e - s <= 400),
  n text not null check (char_length(n) between 1 and 60 and n !~ '[<>[:cntrl:]]'),
  x text not null default '' check (char_length(x) <= 60 and x !~ '[<>[:cntrl:]]'),
  created_at timestamptz not null default now()
);
create table if not exists public.challenge_members (
  challenge_id text not null references public.challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  value numeric not null default 0 check (value between 0 and 100000),
  updated_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index if not exists challenge_members_user on public.challenge_members (user_id);

-- Guildes : un nom, un code d'invitation, 30 membres au plus.
create table if not exists public.guilds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 30 and name !~ '[<>[:cntrl:]]'),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  owner uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.guild_members (
  guild_id uuid not null references public.guilds (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (guild_id, user_id)
);
create index if not exists guild_members_user on public.guild_members (user_id);
-- Clubs (v0.9.9, les guildes à l'écran) : une couleur parmi 6 (0 à 5), choisie par le créateur.
alter table public.guilds add column if not exists color smallint not null default 0 check (color between 0 and 5);
-- Défi du club (v0.9.10) : un défi d'équipe rattaché à un club ; les membres y sont inscrits d'office par l'app.
alter table public.challenges add column if not exists guild uuid references public.guilds (id) on delete cascade;
create index if not exists challenges_guild on public.challenges (guild) where guild is not null;

-- Signalements (prénom ou nom de guilde déplacé) : écrits par l'app, lus seulement depuis le tableau de bord Supabase.
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter uuid references public.profiles (id) on delete set null,
  target uuid references public.profiles (id) on delete cascade,
  guild uuid references public.guilds (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.summaries enable row level security;
alter table public.friendships enable row level security;
alter table public.feed enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;
alter table public.reports enable row level security;

/* =========================================================
   Qui voit qui (toujours par rapport à la personne connectée)
   ========================================================= */

create or replace function public.new_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 8)
$$;

create or replace function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.a = auth.uid() and f.b = other) or (f.a = other and f.b = auth.uid())))
$$;

create or replace function public.in_guild(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guild_members m where m.guild_id = g and m.user_id = auth.uid())
$$;

create or replace function public.shares_guild(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guild_members m1 join public.guild_members m2 on m1.guild_id = m2.guild_id
    where m1.user_id = auth.uid() and m2.user_id = other)
$$;

create or replace function public.in_challenge(c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.challenge_members m where m.challenge_id = c and m.user_id = auth.uid())
$$;

-- Défi d'un de mes clubs (je vois ses scores même avant d'y être inscrit).
create or replace function public.club_challenge(c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.challenges ch join public.guild_members m on m.guild_id = ch.guild
    where ch.id = c and m.user_id = auth.uid())
$$;

create or replace function public.shares_challenge(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.challenge_members m1 join public.challenge_members m2 on m1.challenge_id = m2.challenge_id
    where m1.user_id = auth.uid() and m2.user_id = other)
$$;

-- Prénom visible : moi, mes amis, les demandes en cours (dans les deux sens), mes guildes, mes défis.
create or replace function public.can_see_profile(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other = auth.uid()
    or exists (select 1 from public.friendships f where (f.a = auth.uid() and f.b = other) or (f.a = other and f.b = auth.uid()))
    or public.shares_guild(other) or public.shares_challenge(other)
$$;

-- Résumé chiffré visible : moi, mes amis, mes guildes (pour le classement de guilde).
create or replace function public.can_see_summary(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other = auth.uid() or public.is_friend(other) or public.shares_guild(other)
$$;

/* =========================================================
   Règles de lecture (aucune règle d'écriture : on écrit par les fonctions plus bas)
   ========================================================= */

drop policy if exists "lire profils" on public.profiles;
create policy "lire profils" on public.profiles for select to authenticated using (public.can_see_profile(id));

drop policy if exists "lire résumés" on public.summaries;
create policy "lire résumés" on public.summaries for select to authenticated using (public.can_see_summary(user_id));

drop policy if exists "lire mes liens d'amitié" on public.friendships;
create policy "lire mes liens d'amitié" on public.friendships for select to authenticated using (auth.uid() in (a, b));

drop policy if exists "lire le fil de mes amis" on public.feed;
create policy "lire le fil de mes amis" on public.feed for select to authenticated
  using (user_id = auth.uid() or public.is_friend(user_id) or public.shares_guild(user_id));   -- amis, et membres de mes clubs

drop policy if exists "lire mes défis" on public.challenges;
create policy "lire mes défis" on public.challenges for select to authenticated
  using (owner = auth.uid() or public.in_challenge(id) or public.is_friend(owner) or (guild is not null and public.in_guild(guild)));

drop policy if exists "lire les scores de mes défis" on public.challenge_members;
create policy "lire les scores de mes défis" on public.challenge_members for select to authenticated
  using (public.in_challenge(challenge_id) or public.club_challenge(challenge_id));

drop policy if exists "lire mes guildes" on public.guilds;
create policy "lire mes guildes" on public.guilds for select to authenticated using (public.in_guild(id));

drop policy if exists "lire les membres de mes guildes" on public.guild_members;
create policy "lire les membres de mes guildes" on public.guild_members for select to authenticated using (public.in_guild(guild_id));

-- Lecture seule pour les comptes connectés, rien pour les visiteurs anonymes.
revoke all on public.profiles, public.summaries, public.friendships, public.feed, public.challenges,
  public.challenge_members, public.guilds, public.guild_members, public.reports from anon, authenticated;
grant select on public.profiles, public.summaries, public.friendships, public.feed, public.challenges,
  public.challenge_members, public.guilds, public.guild_members to authenticated;

/* =========================================================
   Fonctions d'écriture (appelées par js/cloud.js). Les erreurs sont des codes courts que l'app traduit.
   ========================================================= */

create or replace function public.me() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return auth.uid();
end $$;

-- Crée mon profil (avec un code ami) ou change mon prénom.
create or replace function public.set_profile(p_name text) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); r public.profiles;
begin
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 1 and 20 or p_name ~ '[<>[:cntrl:]]' then raise exception 'bad_name'; end if;
  update public.profiles set name = p_name where id = me;
  while not found loop
    begin
      insert into public.profiles (id, name, code) values (me, p_name, public.new_code());
    exception when unique_violation then null;   -- code déjà pris (très rare) : on en tire un autre
    end;
    perform 1 from public.profiles where id = me;
  end loop;
  select * into r from public.profiles where id = me;
  return r;
end $$;

-- Mon résumé chiffré. Seules ces clés sont gardées : même liste que SUMMARY_KEYS dans js/cloud.js.
-- Aucune charge (ni tonnage, ni force max) : les amis voient la régularité, pas ce qu'on soulève.
create or replace function public.put_summary(p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); clean jsonb;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad_data'; end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into clean from jsonb_each(p_data)
    where key = any (array['lp', 'total', 'm28', 'ws', 'rec', 'bd', 'last', 'pw', 'wk', 'w0', 'bl']);
  -- wk : séances par semaine (10 semaines au plus), pour les séries à deux et le classement de la semaine
  if clean ? 'wk' and (jsonb_typeof(clean -> 'wk') is distinct from 'array' or jsonb_array_length(clean -> 'wk') > 10) then clean := clean - 'wk'; end if;
  -- bl : badges gagnés (v0.9.16, 40 au plus), pour la fiche ami
  if clean ? 'bl' and (jsonb_typeof(clean -> 'bl') is distinct from 'array' or jsonb_array_length(clean -> 'bl') > 40) then clean := clean - 'bl'; end if;
  if pg_column_size(clean) > 4000 then raise exception 'too_big'; end if;
  insert into public.summaries (user_id, data, updated_at) values (me, clean, now())
    on conflict (user_id) do update set data = excluded.data, updated_at = now();
end $$;

-- Demande d'ami par code. Si l'autre m'avait déjà demandé, on devient amis tout de suite. Renvoie son prénom.
create or replace function public.request_friend(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); other uuid; other_name text;
begin
  select id, name into other, other_name from public.profiles where code = upper(btrim(coalesce(p_code, '')));
  if other is null then raise exception 'unknown_code'; end if;
  if other = me then raise exception 'own_code'; end if;
  if exists (select 1 from public.blocks where (a = me and b = other) or (a = other and b = me)) then raise exception 'unknown_code'; end if;
  update public.friendships set status = 'accepted' where a = other and b = me;
  if found then return other_name; end if;
  if (select count(*) from public.friendships where a = me and status = 'pending') >= 30 then raise exception 'too_many'; end if;
  if (select count(*) from public.friendships where me in (a, b)) >= 200 then raise exception 'too_many'; end if;
  insert into public.friendships (a, b) values (me, other) on conflict do nothing;
  return other_name;
end $$;

create or replace function public.respond_friend(p_other uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if p_accept then
    update public.friendships set status = 'accepted' where a = p_other and b = me and status = 'pending';
  else
    delete from public.friendships where a = p_other and b = me and status = 'pending';
  end if;
end $$;

-- Retirer un ami, ou annuler une demande envoyée.
create or replace function public.remove_friend(p_other uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  delete from public.friendships where (a = me and b = p_other) or (a = p_other and b = me);
end $$;

-- Une ligne de fil. 30 par jour au plus ; les miennes de plus de 90 jours partent au passage.
drop function if exists public.post_event(text, jsonb);
create or replace function public.post_event(p_kind text, p_data jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); new_id bigint;
begin
  if (select count(*) from public.feed where user_id = me and created_at > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  delete from public.feed where user_id = me and created_at < now() - interval '90 days';
  insert into public.feed (user_id, kind, data) values (me, p_kind, coalesce(p_data, '{}'::jsonb)) returning id into new_id;
  return new_id;
end $$;

-- Défis : je crée (ou je reprends) un défi de l'app et j'y entre. p_guild : défi du club (un seul en cours par club).
drop function if exists public.put_challenge(text, text, numeric, date, date, text, text);
drop function if exists public.put_challenge(text, text, numeric, date, date, text, text, boolean);
create or replace function public.put_challenge(p_id text, p_t text, p_g numeric, p_s date, p_e date, p_n text, p_x text, p_team boolean default false, p_guild uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if (select count(*) from public.challenge_members where user_id = me) >= 50 then raise exception 'too_many'; end if;
  if p_guild is not null and not exists (select 1 from public.challenges where id = p_id) then
    if not public.in_guild(p_guild) then raise exception 'not_allowed'; end if;
    if exists (select 1 from public.challenges where guild = p_guild and e >= current_date) then raise exception 'club_busy'; end if;
  end if;
  insert into public.challenges (id, owner, t, g, s, e, n, x, team, guild)
    values (p_id, me, p_t, p_g, p_s, p_e, btrim(p_n), btrim(coalesce(p_x, '')), coalesce(p_team, false) or p_guild is not null, p_guild)
    on conflict (id) do nothing;
  if not exists (select 1 from public.challenges where id = p_id
    and (owner = me or public.is_friend(owner) or (guild is not null and public.in_guild(guild)))) then raise exception 'not_allowed'; end if;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
end $$;

-- Rejoindre le défi d'un ami (il faut être ami avec celui qui l'a lancé), ou celui d'un de mes clubs.
create or replace function public.join_challenge(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); c public.challenges;
begin
  select * into c from public.challenges where id = p_id;
  if c.id is null then raise exception 'unknown_challenge'; end if;
  if c.e < current_date then raise exception 'challenge_over'; end if;
  if c.owner is distinct from me and not public.is_friend(c.owner) and not (c.guild is not null and public.in_guild(c.guild)) then raise exception 'not_allowed'; end if;
  -- un duel (v0.9.15) : seulement l'ami défié, et à deux
  if c.t = 'p' and c.owner is distinct from me and c.x is distinct from me::text then raise exception 'not_allowed'; end if;
  if c.t = 'p' and (select count(*) from public.challenge_members where challenge_id = p_id and user_id <> me) >= 2 then raise exception 'full'; end if;
  if (select count(*) from public.challenge_members where challenge_id = p_id) >= 50 then raise exception 'full'; end if;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
end $$;

create or replace function public.set_score(p_id text, p_value numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  update public.challenge_members set value = least(greatest(coalesce(p_value, 0), 0), 100000), updated_at = now()
    where challenge_id = p_id and user_id = me;
end $$;

create or replace function public.leave_challenge(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  delete from public.challenge_members where challenge_id = p_id and user_id = me;
  delete from public.challenges c where c.id = p_id and not exists (select 1 from public.challenge_members m where m.challenge_id = p_id);
end $$;

-- Guildes : 5 par personne, 30 membres par guilde.
create or replace function public.create_guild(p_name text) returns public.guilds
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g public.guilds;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if (select count(*) from public.guild_members where user_id = me) >= 5 then raise exception 'too_many'; end if;
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 3 and 30 or p_name ~ '[<>[:cntrl:]]' then raise exception 'bad_name'; end if;
  while g.id is null loop
    begin
      insert into public.guilds (name, code, owner) values (p_name, public.new_code(), me) returning * into g;
    exception when unique_violation then null;
    end;
  end loop;
  insert into public.guild_members (guild_id, user_id, role) values (g.id, me, 'owner');
  return g;
end $$;

create or replace function public.join_guild(p_code text) returns public.guilds
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g public.guilds;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  select * into g from public.guilds where code = upper(btrim(coalesce(p_code, '')));
  if g.id is null then raise exception 'unknown_code'; end if;
  if exists (select 1 from public.guild_members where guild_id = g.id and user_id = me) then return g; end if;
  if (select count(*) from public.guild_members where user_id = me) >= 5 then raise exception 'too_many'; end if;
  if (select count(*) from public.guild_members where guild_id = g.id) >= 30 then raise exception 'full'; end if;
  insert into public.guild_members (guild_id, user_id) values (g.id, me);
  return g;
end $$;

-- Quitter. Si le chef part, le plus ancien membre prend sa place ; la guilde vide disparaît.
create or replace function public.leave_guild(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); next_owner uuid;
begin
  delete from public.guild_members where guild_id = p_id and user_id = me;
  if exists (select 1 from public.guilds where id = p_id and owner = me) then
    select user_id into next_owner from public.guild_members where guild_id = p_id order by joined_at limit 1;
    if next_owner is null then
      delete from public.guilds where id = p_id;
    else
      update public.guilds set owner = next_owner where id = p_id;
      update public.guild_members set role = 'owner' where guild_id = p_id and user_id = next_owner;
    end if;
  end if;
end $$;

create or replace function public.kick_member(p_guild uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if not exists (select 1 from public.guilds where id = p_guild and owner = me) then raise exception 'not_allowed'; end if;
  if p_user = me then raise exception 'not_allowed'; end if;
  delete from public.guild_members where guild_id = p_guild and user_id = p_user;
end $$;

create or replace function public.rename_guild(p_guild uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 3 and 30 or p_name ~ '[<>[:cntrl:]]' then raise exception 'bad_name'; end if;
  update public.guilds set name = p_name where id = p_guild and owner = me;
  if not found then raise exception 'not_allowed'; end if;
end $$;

-- Clubs : couleur, et nouveau code d'invitation (l'ancien ne marche plus). Seulement le créateur.
create or replace function public.set_guild_color(p_guild uuid, p_color int) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if p_color is null or p_color not between 0 and 5 then raise exception 'bad_data'; end if;
  update public.guilds set color = p_color where id = p_guild and owner = me;
  if not found then raise exception 'not_allowed'; end if;
end $$;

create or replace function public.new_guild_code(p_guild uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); c text;
begin
  if not exists (select 1 from public.guilds where id = p_guild and owner = me) then raise exception 'not_allowed'; end if;
  loop
    begin
      c := public.new_code();
      update public.guilds set code = c where id = p_guild;
      return c;
    exception when unique_violation then null;
    end;
  end loop;
end $$;

create or replace function public.report(p_target uuid, p_guild uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if (select count(*) from public.reports where reporter = me and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many'; end if;
  insert into public.reports (reporter, target, guild, reason) values (me, p_target, p_guild, left(coalesce(p_reason, ''), 200));
end $$;

-- Supprimer mon compte et tout ce qui s'y rattache (exigé par le RGPD). Mes guildes passent d'abord à un autre membre.
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g uuid;
begin
  for g in select guild_id from public.guild_members where user_id = me loop
    perform public.leave_guild(g);
  end loop;
  delete from auth.users where id = me;
end $$;

/* =========================================================
   Version 2 (social v1 de l'app) : sauvegarde, encouragements, relances, blocages, défis collectifs, invitations.
   Ajouts seulement : rejouer le fichier entier met à jour un projet existant sans rien perdre.
   ========================================================= */

alter table public.challenges add column if not exists team boolean not null default false;   -- défi collectif : on additionne les scores
alter table public.profiles add column if not exists invited_by uuid references public.profiles (id) on delete set null;

-- Sauvegarde du téléphone. « data » : entraînement, nutrition, réglages. Stockée en clair dans la base (chiffrement du disque par l'hébergeur seulement) : lisible par le service. Le cycle n'y est qu'avec l'accord (healthCloud) ; poids, mensurations et repas en sont retirés si la personne le choisit (bodyLocal, v0.9.73).
-- « vault » : cycle, grossesse et post-partum, chiffrés SUR LE TÉLÉPHONE avec le code de récupération : illisibles ici.
create table if not exists public.backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  vault text check (vault is null or (char_length(vault) < 2000000 and vault ~ '^[A-Za-z0-9_.-]+$')),
  app text not null default '' check (char_length(app) <= 20),
  updated_at timestamptz not null default now()
);

-- Encouragements en un geste sur une ligne du fil (pas de texte libre : rien à modérer).
create table if not exists public.cheers (
  event_id bigint not null references public.feed (id) on delete cascade,
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('bravo', 'force', 'feu')),
  created_at timestamptz not null default now(),
  primary key (event_id, from_user)
);
create index if not exists cheers_to on public.cheers (to_user, created_at desc);

-- « Motiver » un ami : une fois par jour et par ami.
create table if not exists public.nudges (
  id bigint generated always as identity primary key,
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists nudges_to on public.nudges (to_user, created_at desc);
create index if not exists nudges_from on public.nudges (from_user, created_at desc);

-- a a bloqué b : plus d'amitié, plus de demande possible dans un sens ni dans l'autre.
create table if not exists public.blocks (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);

alter table public.backups enable row level security;
alter table public.cheers enable row level security;
alter table public.nudges enable row level security;
alter table public.blocks enable row level security;

drop policy if exists "lire ma sauvegarde" on public.backups;
create policy "lire ma sauvegarde" on public.backups for select to authenticated using (user_id = auth.uid());
drop policy if exists "lire les encouragements" on public.cheers;
create policy "lire les encouragements" on public.cheers for select to authenticated
  using (to_user = auth.uid() or from_user = auth.uid() or public.is_friend(to_user) or public.shares_guild(to_user));
drop policy if exists "lire mes relances" on public.nudges;
create policy "lire mes relances" on public.nudges for select to authenticated using (auth.uid() in (to_user, from_user));
drop policy if exists "lire mes blocages" on public.blocks;
create policy "lire mes blocages" on public.blocks for select to authenticated using (a = auth.uid());

revoke all on public.backups, public.cheers, public.nudges, public.blocks from anon, authenticated;
grant select on public.backups, public.cheers, public.nudges, public.blocks to authenticated;

-- Ma sauvegarde (remplace la précédente). Renvoie l'heure enregistrée.
-- p_vault : la partie chiffrée ; '' l'efface ; null garde celle déjà en ligne (téléphone qui n'a pas encore le code).
create or replace function public.put_backup(p_data jsonb, p_vault text, p_app text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); t timestamptz := now();
begin
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad_data'; end if;
  if pg_column_size(p_data) > 3000000 then raise exception 'too_big'; end if;
  insert into public.backups (user_id, data, vault, app, updated_at) values (me, p_data, nullif(p_vault, ''), left(coalesce(p_app, ''), 20), t)
    on conflict (user_id) do update set data = excluded.data, app = excluded.app, updated_at = t,
      vault = case when p_vault is null then public.backups.vault else nullif(p_vault, '') end;
  return t;
end $$;

-- Ma sauvegarde, seulement si le compte n'a pas changé depuis ma dernière lecture (v0.9.8, synchronisation entre appareils).
-- p_expect : l'heure lue juste avant (updated_at), ou null si je n'ai vu aucune sauvegarde. Si un autre appareil a écrit
-- entre-temps : erreur « conflict », l'app relit, réunit et renvoie. Même règle que put_backup pour p_vault.
create or replace function public.put_backup_if(p_data jsonb, p_vault text, p_app text, p_expect timestamptz) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); t timestamptz := clock_timestamp(); cur timestamptz;
begin
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad_data'; end if;
  if pg_column_size(p_data) > 3000000 then raise exception 'too_big'; end if;
  select updated_at into cur from public.backups where user_id = me for update;   -- verrou : deux écritures ne se croisent pas
  if found and (p_expect is null or cur <> p_expect) then raise exception 'conflict'; end if;
  if not found and p_expect is not null then raise exception 'conflict'; end if;
  insert into public.backups (user_id, data, vault, app, updated_at) values (me, p_data, nullif(p_vault, ''), left(coalesce(p_app, ''), 20), t)
    on conflict (user_id) do update set data = excluded.data, app = excluded.app, updated_at = t,
      vault = case when p_vault is null then public.backups.vault else nullif(p_vault, '') end;
  return t;
end $$;

-- =========================================================
-- Erreurs de l'app (v0.9.8) : quand l'app plante sur un téléphone, elle envoie le message, l'écran et la version.
-- Rien qui identifie la personne (ni compte, ni e-mail, ni adresse IP gardée) ; personne ne les lit par l'API :
-- seulement dans le tableau de bord Supabase. Gardées 90 jours. Au plus 300 par heure en tout (contre les abus).
-- =========================================================
create table if not exists public.app_errors (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  app text not null default '' check (char_length(app) <= 20),
  screen text not null default '' check (char_length(screen) <= 40),
  msg text not null default '' check (char_length(msg) <= 500),
  stack text not null default '' check (char_length(stack) <= 2000),
  device text not null default '' check (char_length(device) <= 60)
);
create index if not exists app_errors_at on public.app_errors (at);
alter table public.app_errors enable row level security;   -- aucune règle : ni lecture ni écriture directe par l'API
revoke all on public.app_errors from anon, authenticated;

create or replace function public.log_error(p_app text, p_screen text, p_msg text, p_stack text, p_device text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.app_errors where at > now() - interval '1 hour') >= 300 then return; end if;
  delete from public.app_errors where at < now() - interval '90 days';
  insert into public.app_errors (app, screen, msg, stack, device)
  values (left(coalesce(p_app, ''), 20), left(coalesce(p_screen, ''), 40), left(coalesce(p_msg, ''), 500), left(coalesce(p_stack, ''), 2000), left(coalesce(p_device, ''), 60));
end $$;

-- Retirer une de mes lignes du fil (« ne pas partager cette séance ») : repérée par l'identifiant local « u ».
create or replace function public.delete_event(p_u text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  delete from public.feed where user_id = me and data ->> 'u' = p_u;
end $$;

-- Photo de séance (v0.9.3) : marquer (ou démarquer) une de mes lignes du fil « avec photo ». L'image est dans l'espace « feed ».
create or replace function public.set_event_photo(p_u text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  update public.feed set data = case when coalesce(p_on, false) then data || '{"ph": 1}'::jsonb else data - 'ph' end
    where user_id = me and data ->> 'u' = left(coalesce(p_u, ''), 24);
end $$;

-- Encourager (ou retirer son encouragement si on touche le même). Seulement sur le fil d'un ami ou d'un membre de mes clubs.
create or replace function public.cheer(p_event bigint, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; was text;
begin
  select user_id into owner from public.feed where id = p_event;
  if owner is null then raise exception 'not_allowed'; end if;
  if owner = me or not (public.is_friend(owner) or public.shares_guild(owner)) then raise exception 'not_allowed'; end if;
  if p_kind not in ('bravo', 'force', 'feu') then raise exception 'bad_data'; end if;
  select kind into was from public.cheers where event_id = p_event and from_user = me;
  if was = p_kind then
    delete from public.cheers where event_id = p_event and from_user = me;
    return null;
  end if;
  if (select count(*) from public.cheers where from_user = me and created_at > now() - interval '1 day') >= 200 then raise exception 'too_many'; end if;
  insert into public.cheers (event_id, from_user, to_user, kind) values (p_event, me, owner, p_kind)
    on conflict (event_id, from_user) do update set kind = excluded.kind, created_at = now();
  return p_kind;
end $$;

-- Motiver un ami : une fois par jour. Les relances de plus de 30 jours partent au passage.
create or replace function public.nudge(p_other uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if not public.is_friend(p_other) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.nudges where from_user = me and to_user = p_other and created_at > now() - interval '20 hours') then raise exception 'too_many'; end if;
  delete from public.nudges where created_at < now() - interval '30 days' and (from_user = me or to_user = me);
  insert into public.nudges (from_user, to_user) values (me, p_other);
end $$;

-- Bloquer : l'amitié et les demandes disparaissent, et plus aucune demande n'est possible entre nous.
create or replace function public.block_user(p_other uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if p_other = me then raise exception 'not_allowed'; end if;
  delete from public.friendships where (a = me and b = p_other) or (a = p_other and b = me);
  delete from public.nudges where (from_user = p_other and to_user = me);
  insert into public.blocks (a, b) values (me, p_other) on conflict do nothing;
end $$;
create or replace function public.unblock_user(p_other uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  delete from public.blocks where a = me and b = p_other;
end $$;

-- Arrivé par le lien d'invitation d'un ami : on note qui a invité (pour savoir si les invitations marchent).
-- Seulement dans les 2 jours qui suivent la création du compte, et une seule fois.
create or replace function public.set_inviter(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); other uuid;
begin
  select id into other from public.profiles where code = upper(btrim(coalesce(p_code, '')));
  if other is null or other = me then return; end if;
  update public.profiles set invited_by = other where id = me and invited_by is null and created_at > now() - interval '2 days';
end $$;

/* =========================================================
   Droits d'appel : seulement les comptes connectés, seulement ces fonctions.
   ========================================================= */
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.is_friend(uuid), public.in_guild(uuid), public.shares_guild(uuid), public.in_challenge(text),
  public.shares_challenge(uuid), public.club_challenge(text), public.can_see_profile(uuid), public.can_see_summary(uuid), public.me(),
  public.set_profile(text), public.put_summary(jsonb), public.request_friend(text), public.respond_friend(uuid, boolean),
  public.remove_friend(uuid), public.post_event(text, jsonb),
  public.put_challenge(text, text, numeric, date, date, text, text, boolean, uuid), public.join_challenge(text), public.set_score(text, numeric),
  public.leave_challenge(text), public.create_guild(text), public.join_guild(text), public.leave_guild(uuid),
  public.kick_member(uuid, uuid), public.rename_guild(uuid, text), public.set_guild_color(uuid, int), public.new_guild_code(uuid), public.report(uuid, uuid, text), public.delete_me(),
  public.put_backup(jsonb, text, text), public.delete_event(text), public.cheer(bigint, text), public.nudge(uuid),
  public.block_user(uuid), public.unblock_user(uuid), public.set_inviter(text), public.set_event_photo(text, boolean),
  public.put_backup_if(jsonb, text, text, timestamptz)
to authenticated;
-- Les erreurs viennent aussi des téléphones sans compte.
grant execute on function public.log_error(text, text, text, text, text) to anon, authenticated;
-- new_code() reste interne (appelée par les fonctions ci-dessus, qui tournent avec les droits du propriétaire).

-- =========================================================
-- Photos de progression (v0.9.2) : espace de fichiers privé, un dossier par compte (« <id du compte>/<date>_<id>.jpg »).
-- Personne d'autre que le compte ne lit, n'écrit ni ne supprime ses photos. JPEG de 3 Mo au plus.
-- Suppression du compte : l'app retire d'abord les photos (Supabase interdit de vider l'espace de fichiers en SQL).
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos : lire les miennes" on storage.objects;
drop policy if exists "photos : ajouter les miennes" on storage.objects;
drop policy if exists "photos : remplacer les miennes" on storage.objects;
drop policy if exists "photos : supprimer les miennes" on storage.objects;
create policy "photos : lire les miennes" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos : ajouter les miennes" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos : remplacer les miennes" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos : supprimer les miennes" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =========================================================
-- Photos de séance dans le fil (v0.9.3) : espace « feed », un dossier par compte (« <id du compte>/<séance>.jpg »).
-- Je lis les miennes et celles de mes amis ; je n'écris et ne supprime que les miennes. JPEG de 2 Mo au plus.
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feed', 'feed', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "fil : lire les miennes et celles de mes amis" on storage.objects;
drop policy if exists "fil : ajouter les miennes" on storage.objects;
drop policy if exists "fil : remplacer les miennes" on storage.objects;
drop policy if exists "fil : supprimer les miennes" on storage.objects;
create policy "fil : lire les miennes et celles de mes amis" on storage.objects for select to authenticated
  using (bucket_id = 'feed' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_friend(((storage.foldername(name))[1])::uuid)));
create policy "fil : ajouter les miennes" on storage.objects for insert to authenticated
  with check (bucket_id = 'feed' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fil : remplacer les miennes" on storage.objects for update to authenticated
  using (bucket_id = 'feed' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'feed' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fil : supprimer les miennes" on storage.objects for delete to authenticated
  using (bucket_id = 'feed' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =========================================================
-- v0.9.15 : accueil des invités, parrainage, duel de la semaine.
-- =========================================================
-- Duel de la semaine : un défi de type « p » (pour-cent du programme), x = l'ami défié. Deux personnes au plus.
alter table public.challenges drop constraint if exists challenges_t_check;
alter table public.challenges add constraint challenges_t_check check (t in ('s', 'v', 'l', 'c', 'p', 'w', 'k'));

-- Aperçu d'une invitation, lisible sans compte : le prénom de l'invitant ; pour un club, son nom, sa couleur, le nombre
-- de membres et le défi en cours (titre, objectif, total). Rien d'autre. Les codes (8 caractères parmi 32) ne se devinent pas.
create or replace function public.invite_preview(p_kind text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code, ''))); r jsonb; gid uuid;
begin
  if c !~ '^[A-HJ-NP-Z2-9]{8}$' then return null; end if;
  if p_kind = 'f' then
    select jsonb_build_object('name', name) into r from public.profiles where code = c;
    return r;
  end if;
  if p_kind = 'c' then
    select id, jsonb_build_object('name', name, 'color', color) into gid, r from public.guilds where code = c;
    if gid is null then return null; end if;
    r := r || jsonb_build_object('members', (select count(*) from public.guild_members where guild_id = gid));
    r := r || coalesce((select jsonb_build_object('ch', jsonb_build_object('n', ch.n, 't', ch.t, 'g', ch.g, 'e', ch.e,
        'v', coalesce((select sum(m.value) from public.challenge_members m where m.challenge_id = ch.id), 0)))
      from public.challenges ch where ch.guild = gid and ch.e >= current_date order by ch.created_at desc limit 1), '{}'::jsonb);
    return r;
  end if;
  return null;
end $$;

-- Combien de personnes ont créé leur compte avec mon lien (badge « Recruteur »).
create or replace function public.invite_count() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.profiles where invited_by = public.me();
$$;

revoke execute on function public.invite_preview(text, text), public.invite_count() from public, anon, authenticated;
grant execute on function public.invite_preview(text, text) to anon, authenticated;
grant execute on function public.invite_count() to authenticated;

-- =========================================================
-- v0.9.16 : la vie du fil. Commentaires, séance à deux proposée, badges dans le résumé.
-- =========================================================
-- Commentaires : texte court (140 caractères) sous une ligne du fil. Lus par ceux qui voient la ligne (amis et membres
-- d'un même club que son auteur). Supprimables par leur auteur et par l'auteur de la ligne ; signalables (report).
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.feed (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,   -- l'auteur de la ligne du fil
  body text not null check (char_length(body) between 1 and 140 and body !~ '[<>[:cntrl:]]'),
  created_at timestamptz not null default now()
);
create index if not exists comments_event on public.comments (event_id, created_at);
create index if not exists comments_to on public.comments (to_user, created_at desc);
alter table public.comments enable row level security;
drop policy if exists "lire les commentaires" on public.comments;
create policy "lire les commentaires" on public.comments for select to authenticated
  using (user_id = auth.uid() or to_user = auth.uid() or public.is_friend(to_user) or public.shares_guild(to_user));

create or replace function public.add_comment(p_event bigint, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; txt text; new_id bigint;
begin
  select user_id into owner from public.feed where id = p_event;
  if owner is null then raise exception 'not_allowed'; end if;
  if owner <> me and not (public.is_friend(owner) or public.shares_guild(owner)) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.blocks where (a = me and b = owner) or (a = owner and b = me)) then raise exception 'not_allowed'; end if;
  txt := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(txt) not between 1 and 140 or txt ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if (select count(*) from public.comments where user_id = me and created_at > now() - interval '1 day') >= 50 then raise exception 'too_many'; end if;
  if (select count(*) from public.comments where event_id = p_event) >= 100 then raise exception 'too_many'; end if;
  insert into public.comments (event_id, user_id, to_user, body) values (p_event, me, owner, txt) returning id into new_id;
  return new_id;
end $$;

create or replace function public.delete_comment(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  delete from public.comments where id = p_id and (user_id = me or to_user = me);
end $$;

-- Séance à deux : « On s'entraîne ensemble ? » avec le nom de la séance et ses exercices (sans charges). Une par jour et par ami.
alter table public.nudges add column if not exists kind text not null default 'nudge' check (kind in ('nudge', 'duo'));
alter table public.nudges add column if not exists data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 1000);
create or replace function public.duo_invite(p_other uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); clean jsonb;
begin
  if not public.is_friend(p_other) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.nudges where from_user = me and to_user = p_other and kind = 'duo' and created_at > now() - interval '20 hours') then raise exception 'too_many'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad_data'; end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into clean from jsonb_each(p_data) where key = any (array['n', 'ex']);
  if pg_column_size(clean) >= 1000 then raise exception 'too_big'; end if;
  delete from public.nudges where created_at < now() - interval '30 days' and (from_user = me or to_user = me);
  insert into public.nudges (from_user, to_user, kind, data) values (me, p_other, 'duo', clean);
end $$;

revoke execute on function public.add_comment(bigint, text), public.delete_comment(bigint), public.duo_invite(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.add_comment(bigint, text), public.delete_comment(bigint), public.duo_invite(uuid, jsonb) to authenticated;

-- Visibilité par ligne du fil (v0.9.16) : data.v = 'a' (amis et clubs, par défaut), 'f' (amis seulement), 'm' (moi seulement).
create or replace function public.sees_event(p_user uuid, p_data jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user = auth.uid() or (coalesce(p_data ->> 'v', 'a') <> 'm'
    and (public.is_friend(p_user) or (coalesce(p_data ->> 'v', 'a') = 'a' and public.shares_guild(p_user))))
$$;
drop policy if exists "lire le fil de mes amis" on public.feed;
create policy "lire le fil de mes amis" on public.feed for select to authenticated using (public.sees_event(user_id, data));

create or replace function public.set_event_vis(p_u text, p_v text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if p_v not in ('a', 'f', 'm') then raise exception 'bad_data'; end if;
  update public.feed set data = data || jsonb_build_object('v', p_v) where user_id = me and data ->> 'u' = left(coalesce(p_u, ''), 24);
end $$;

-- Encourager et commenter : seulement une ligne que je vois.
create or replace function public.cheer(p_event bigint, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; d jsonb; was text;
begin
  select user_id, data into owner, d from public.feed where id = p_event;
  if owner is null or owner = me or not public.sees_event(owner, d) then raise exception 'not_allowed'; end if;
  if p_kind not in ('bravo', 'force', 'feu') then raise exception 'bad_data'; end if;
  select kind into was from public.cheers where event_id = p_event and from_user = me;
  if was = p_kind then
    delete from public.cheers where event_id = p_event and from_user = me;
    return null;
  end if;
  if (select count(*) from public.cheers where from_user = me and created_at > now() - interval '1 day') >= 200 then raise exception 'too_many'; end if;
  insert into public.cheers (event_id, from_user, to_user, kind) values (p_event, me, owner, p_kind)
    on conflict (event_id, from_user) do update set kind = excluded.kind, created_at = now();
  return p_kind;
end $$;

create or replace function public.add_comment(p_event bigint, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; d jsonb; txt text; new_id bigint;
begin
  select user_id, data into owner, d from public.feed where id = p_event;
  if owner is null or not public.sees_event(owner, d) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.blocks where (a = me and b = owner) or (a = owner and b = me)) then raise exception 'not_allowed'; end if;
  txt := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(txt) not between 1 and 140 or txt ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if (select count(*) from public.comments where user_id = me and created_at > now() - interval '1 day') >= 50 then raise exception 'too_many'; end if;
  if (select count(*) from public.comments where event_id = p_event) >= 100 then raise exception 'too_many'; end if;
  insert into public.comments (event_id, user_id, to_user, body) values (p_event, me, owner, txt) returning id into new_id;
  return new_id;
end $$;

-- Les commentaires suivent la ligne : on les lit seulement si on voit la ligne.
drop policy if exists "lire les commentaires" on public.comments;
create policy "lire les commentaires" on public.comments for select to authenticated
  using (exists (select 1 from public.feed f where f.id = event_id and public.sees_event(f.user_id, f.data)));

revoke execute on function public.sees_event(uuid, jsonb), public.set_event_vis(text, text) from public, anon, authenticated;
grant execute on function public.sees_event(uuid, jsonb), public.set_event_vis(text, text), public.cheer(bigint, text) to authenticated;

-- Inviter un ami dans un club depuis l'app (v0.9.17) : une relance de type 'club' avec { g: id du club, n: son nom }.
-- Le code du club ne circule pas : l'ami accepte par l'id de l'invitation, le serveur vérifie tout.
alter table public.nudges drop constraint if exists nudges_kind_check;
alter table public.nudges add constraint nudges_kind_check check (kind in ('nudge', 'duo', 'club'));
create or replace function public.club_invite(p_guild uuid, p_other uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g public.guilds;
begin
  if not public.in_guild(p_guild) or not public.is_friend(p_other) then raise exception 'not_allowed'; end if;
  select * into g from public.guilds where id = p_guild;
  if exists (select 1 from public.guild_members where guild_id = p_guild and user_id = p_other) then raise exception 'already'; end if;
  if (select count(*) from public.guild_members where guild_id = p_guild) >= 30 then raise exception 'full'; end if;
  if exists (select 1 from public.nudges where from_user = me and to_user = p_other and kind = 'club' and data ->> 'g' = p_guild::text and created_at > now() - interval '7 days') then raise exception 'too_many'; end if;
  if (select count(*) from public.nudges where from_user = me and kind = 'club' and created_at > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  delete from public.nudges where created_at < now() - interval '30 days' and (from_user = me or to_user = me);
  insert into public.nudges (from_user, to_user, kind, data) values (me, p_other, 'club', jsonb_build_object('g', g.id, 'n', g.name));
end $$;
-- Répondre : oui = rejoindre le club (mêmes limites que join_guild) ; non = l'invitation disparaît.
create or replace function public.club_answer(p_id bigint, p_yes boolean) returns public.guilds
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); n public.nudges; g public.guilds;
begin
  select * into n from public.nudges where id = p_id and to_user = me and kind = 'club';
  if n.id is null then raise exception 'gone'; end if;
  delete from public.nudges where to_user = me and kind = 'club' and data ->> 'g' = n.data ->> 'g';
  if not coalesce(p_yes, false) then return null; end if;
  select * into g from public.guilds where id = (n.data ->> 'g')::uuid;
  if g.id is null or not exists (select 1 from public.guild_members where guild_id = g.id and user_id = n.from_user) then raise exception 'gone'; end if;
  if exists (select 1 from public.guild_members where guild_id = g.id and user_id = me) then return g; end if;
  if (select count(*) from public.guild_members where user_id = me) >= 5 then raise exception 'too_many'; end if;
  if (select count(*) from public.guild_members where guild_id = g.id) >= 30 then raise exception 'full'; end if;
  insert into public.guild_members (guild_id, user_id) values (g.id, me);
  return g;
end $$;
revoke execute on function public.club_invite(uuid, uuid), public.club_answer(bigint, boolean) from public, anon, authenticated;
grant execute on function public.club_invite(uuid, uuid), public.club_answer(bigint, boolean) to authenticated;

-- =========================================================
-- v0.9.49 : préparation du fil public (décisions du 14 décembre 2026, doc interne du social, « Fil public »).
-- Profil public coupé par défaut, réservé aux adultes (âge déclaré dans l'app) ; on s'abonne sans accord ;
-- les inconnus adultes réagissent et commentent une séance publique (sauf si l'auteur l'a coupé).
-- Le fil des amis ne change pas : la règle de lecture de « feed » reste celle des amis et des clubs ;
-- les séances publiques ne se lisent que par public_feed(). Le code ami n'est jamais montré à un inconnu.
-- =========================================================
alter table public.profiles add column if not exists adult boolean not null default false;          -- 18 ans et plus (déclaré)
alter table public.profiles add column if not exists pub boolean not null default false;            -- profil public
alter table public.profiles add column if not exists handle text;                                   -- pseudo public, unique
alter table public.profiles add column if not exists strangers_cm boolean not null default true;    -- les inconnus peuvent commenter
alter table public.profiles drop constraint if exists profiles_handle_check;
alter table public.profiles add constraint profiles_handle_check check (handle is null or handle ~ '^[a-z0-9_.]{3,20}$');
create unique index if not exists profiles_handle on public.profiles (handle) where handle is not null;

-- Abonnements : je suis quelqu'un qui a un profil public. Pas d'accord à donner ; un blocage les efface.
create table if not exists public.follows (
  follower uuid not null references public.profiles (id) on delete cascade,
  followee uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
create index if not exists follows_followee on public.follows (followee);
alter table public.follows enable row level security;
drop policy if exists "lire mes abonnements" on public.follows;
create policy "lire mes abonnements" on public.follows for select to authenticated using (auth.uid() in (follower, followee));

-- Mots refusés dans les commentaires (tous, amis compris). La liste se complète ici, par l'éditeur de l'app.
create table if not exists public.banned_words (w text primary key check (w ~ '^[a-z0-9àâäçéèêëîïôöùûüÿœ ''-]{2,30}$'));
alter table public.banned_words enable row level security;   -- aucune règle : illisible par l'API
insert into public.banned_words (w) values
  ('connard'), ('connasse'), ('salope'), ('salaud'), ('pute'), ('putain de merde'), ('enculé'), ('encule'), ('enculer'),
  ('fdp'), ('ntm'), ('nique ta mère'), ('nique ta mere'), ('ta gueule'), ('pd'), ('pédé'), ('pede'), ('tapette'), ('gouine'),
  ('négro'), ('negro'), ('bougnoule'), ('youpin'), ('bicot'), ('chinetoque'), ('raton'), ('mongol'), ('attardé'), ('grosse vache'),
  ('suicide-toi'), ('suicide toi'), ('crève'), ('creve'), ('va mourir'), ('nudes'), ('snap moi'), ('ajoute moi sur'),
  ('fuck'), ('fucking'), ('bitch'), ('slut'), ('whore'), ('faggot'), ('nigger'), ('nigga'), ('retard'), ('kys'), ('kill yourself')
on conflict do nothing;

create or replace function public.clean_text(p_txt text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.banned_words b
    where (' ' || lower(regexp_replace(coalesce(p_txt, ''), '[^[:alnum:]àâäçéèêëîïôöùûüÿœ'' -]+', ' ', 'g')) || ' ') like '% ' || b.w || ' %')
$$;

create or replace function public.blocked_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (a = auth.uid() and b = other) or (a = other and b = auth.uid()))
$$;
create or replace function public.is_public(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = other and pub and adult and handle is not null)
$$;
create or replace function public.i_am_adult() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select adult from public.profiles where id = auth.uid()), false)
$$;
-- Une ligne publique se voit par un adulte connecté, si son auteur est public et que personne n'a bloqué l'autre.
create or replace function public.sees_public(p_user uuid, p_data jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_data ->> 'v', '') = 'p' and public.is_public(p_user) and public.i_am_adult() and not public.blocked_with(p_user)
$$;
-- Les amis voient aussi une ligne publique (data.v = 'p' : visible des amis et des clubs, comme 'a').
create or replace function public.sees_event(p_user uuid, p_data jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user = auth.uid() or (coalesce(p_data ->> 'v', 'a') <> 'm'
    and (public.is_friend(p_user) or (coalesce(p_data ->> 'v', 'a') in ('a', 'p') and public.shares_guild(p_user))))
$$;

-- Mes réglages publics. Passer en public demande 18 ans et un pseudo ; repasser en privé garde le pseudo.
create or replace function public.set_public(p_adult boolean, p_pub boolean, p_handle text, p_strangers_cm boolean) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); h text := nullif(lower(btrim(coalesce(p_handle, ''))), ''); r public.profiles;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if h is not null and h !~ '^[a-z0-9_.]{3,20}$' then raise exception 'bad_handle'; end if;
  if h is not null and not public.clean_text(replace(replace(h, '_', ' '), '.', ' ')) then raise exception 'bad_handle'; end if;
  if coalesce(p_pub, false) and not coalesce(p_adult, false) then raise exception 'adult_only'; end if;
  if coalesce(p_pub, false) and h is null and (select handle from public.profiles where id = me) is null then raise exception 'bad_handle'; end if;
  begin
    update public.profiles set adult = coalesce(p_adult, false), pub = coalesce(p_pub, false) and coalesce(p_adult, false),
      handle = coalesce(h, handle), strangers_cm = coalesce(p_strangers_cm, true) where id = me;
  exception when unique_violation then raise exception 'handle_taken';
  end;
  if not coalesce(p_adult, false) then delete from public.follows where follower = me or followee = me; end if;   -- mineur : rien de public
  update public.feed set data = data || '{"v":"a"}' where user_id = me and data ->> 'v' = 'p' and not public.is_public(me);
  select * into r from public.profiles where id = me;
  return r;
end $$;

-- Visibilité d'une ligne : 'p' (public) seulement avec un profil public.
create or replace function public.set_event_vis(p_u text, p_v text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if p_v not in ('a', 'f', 'm', 'p') then raise exception 'bad_data'; end if;
  if p_v = 'p' and not public.is_public(me) then raise exception 'not_public'; end if;
  update public.feed set data = data || jsonb_build_object('v', p_v) where user_id = me and data ->> 'u' = left(coalesce(p_u, ''), 24);
end $$;

create or replace function public.follow(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if p_user = me or not public.i_am_adult() or not public.is_public(p_user) or public.blocked_with(p_user) then raise exception 'not_allowed'; end if;
  if (select count(*) from public.follows where follower = me) >= 500 then raise exception 'too_many'; end if;
  if (select count(*) from public.follows where follower = me and created_at > now() - interval '1 day') >= 100 then raise exception 'too_many'; end if;
  insert into public.follows (follower, followee) values (me, p_user) on conflict do nothing;
end $$;
create or replace function public.unfollow(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where follower = public.me() and followee = p_user;
end $$;
-- Retirer un abonné (sans le bloquer).
create or replace function public.drop_follower(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where follower = p_user and followee = public.me();
end $$;

-- Un blocage efface les abonnements dans les deux sens.
create or replace function public.blocks_unfollow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where (follower = new.a and followee = new.b) or (follower = new.b and followee = new.a);
  return new;
end $$;
drop trigger if exists blocks_unfollow on public.blocks;
create trigger blocks_unfollow after insert on public.blocks for each row execute function public.blocks_unfollow();

-- Fil public : p_mode 'follow' (mes abonnements) ou 'discover' (tous les profils publics). 14 derniers jours, 30 lignes.
-- Ce qui sort : la ligne, le prénom et le pseudo de l'auteur, ses abonnés, si je le suis. Jamais son code ami.
drop function if exists public.public_feed(text, timestamptz);   -- recréée avec l'avatar en v0.9.53 (type de retour différent)
create function public.public_feed(p_mode text, p_before timestamptz default null) returns table
  (id bigint, user_id uuid, kind text, data jsonb, created_at timestamptz, name text, handle text, followers bigint, following boolean)
language sql stable security definer set search_path = '' as $$
  select f.id, f.user_id, f.kind, f.data, f.created_at, p.name, p.handle,
    (select count(*) from public.follows x where x.followee = f.user_id),
    exists (select 1 from public.follows x where x.follower = auth.uid() and x.followee = f.user_id)
  from public.feed f join public.profiles p on p.id = f.user_id
  where public.i_am_adult() and f.data ->> 'v' = 'p' and p.pub and p.adult and p.handle is not null
    and f.kind in ('session', 'cardio') and f.created_at > now() - interval '14 days' and f.created_at < coalesce(p_before, now() + interval '1 minute')
    and f.user_id <> auth.uid() and not public.blocked_with(f.user_id)
    and (p_mode = 'discover' or exists (select 1 from public.follows x where x.follower = auth.uid() and x.followee = f.user_id))
  order by f.created_at desc limit 30
$$;
-- Profils à suivre : les plus réguliers des 28 derniers jours (résumé : m28, ws, lp ; jamais de charges).
drop function if exists public.public_people(int);   -- recréée avec l'avatar en v0.9.53 (type de retour différent)
create function public.public_people(p_limit int default 12) returns table
  (id uuid, name text, handle text, followers bigint, following boolean, sum jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.handle, (select count(*) from public.follows x where x.followee = p.id),
    exists (select 1 from public.follows x where x.follower = auth.uid() and x.followee = p.id),
    coalesce((select jsonb_build_object('m28', s.data -> 'm28', 'ws', s.data -> 'ws', 'lp', s.data -> 'lp') from public.summaries s where s.user_id = p.id), '{}'::jsonb)
  from public.profiles p
  where public.i_am_adult() and p.pub and p.adult and p.handle is not null and p.id <> auth.uid() and not public.blocked_with(p.id)
  order by coalesce((select (s.data ->> 'm28')::int from public.summaries s where s.user_id = p.id), 0) desc, p.created_at
  limit least(greatest(coalesce(p_limit, 12), 1), 50)
$$;

-- Réagir, commenter, lire les réactions et commentaires : aussi sur une ligne publique.
create or replace function public.cheer(p_event bigint, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; d jsonb; was text;
begin
  select user_id, data into owner, d from public.feed where id = p_event;
  if owner is null or owner = me or not (public.sees_event(owner, d) or public.sees_public(owner, d)) then raise exception 'not_allowed'; end if;
  if p_kind not in ('bravo', 'force', 'feu') then raise exception 'bad_data'; end if;
  select kind into was from public.cheers where event_id = p_event and from_user = me;
  if was = p_kind then
    delete from public.cheers where event_id = p_event and from_user = me;
    return null;
  end if;
  if (select count(*) from public.cheers where from_user = me and created_at > now() - interval '1 day') >= 200 then raise exception 'too_many'; end if;
  insert into public.cheers (event_id, from_user, to_user, kind) values (p_event, me, owner, p_kind)
    on conflict (event_id, from_user) do update set kind = excluded.kind, created_at = now();
  return p_kind;
end $$;

create or replace function public.add_comment(p_event bigint, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; d jsonb; txt text; new_id bigint; stranger boolean;
begin
  select user_id, data into owner, d from public.feed where id = p_event;
  if owner is null then raise exception 'not_allowed'; end if;
  stranger := not public.sees_event(owner, d);
  if stranger and not public.sees_public(owner, d) then raise exception 'not_allowed'; end if;
  if stranger and not coalesce((select strangers_cm from public.profiles where id = owner), true) then raise exception 'closed'; end if;
  if public.blocked_with(owner) then raise exception 'not_allowed'; end if;
  txt := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(txt) not between 1 and 140 or txt ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if not public.clean_text(txt) then raise exception 'bad_words'; end if;
  if (select count(*) from public.comments where user_id = me and created_at > now() - interval '1 day') >= 50 then raise exception 'too_many'; end if;
  if stranger and (select count(*) from public.comments c join public.feed f on f.id = c.event_id
      where c.user_id = me and c.created_at > now() - interval '1 day' and not public.sees_event(f.user_id, f.data)) >= 20 then raise exception 'too_many'; end if;
  if (select count(*) from public.comments where event_id = p_event) >= 100 then raise exception 'too_many'; end if;
  insert into public.comments (event_id, user_id, to_user, body) values (p_event, me, owner, txt) returning id into new_id;
  return new_id;
end $$;

-- Les règles de lecture passent par ces fonctions : la table du fil elle-même reste fermée aux inconnus.
create or replace function public.can_read_event(p_event bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.feed f where f.id = p_event and (public.sees_event(f.user_id, f.data) or public.sees_public(f.user_id, f.data)))
$$;
create or replace function public.can_read_photo(p_owner text, p_file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.feed f where f.user_id::text = p_owner and f.data ->> 'u' = split_part(p_file, '.', 1)
    and (public.sees_event(f.user_id, f.data) or public.sees_public(f.user_id, f.data)))
$$;
drop policy if exists "lire les commentaires" on public.comments;
create policy "lire les commentaires" on public.comments for select to authenticated
  using (public.can_read_event(event_id));
drop policy if exists "lire les encouragements" on public.cheers;
create policy "lire les encouragements" on public.cheers for select to authenticated
  using (to_user = auth.uid() or from_user = auth.uid() or public.is_friend(to_user) or public.shares_guild(to_user)
    or public.can_read_event(event_id));
-- Prénoms et pseudos pour le fil public (commentateurs, abonnés, profils publics) : jamais le code ami.
create or replace function public.public_names(p_ids uuid[]) returns table (id uuid, name text, handle text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.handle from public.profiles p
  where p.id = any (p_ids[1:200]) and public.i_am_adult() and not public.blocked_with(p.id)
    and (public.can_see_profile(p.id) or exists (select 1 from public.comments c where c.user_id = p.id and (c.to_user = auth.uid() or public.can_read_event(c.event_id)))
      or exists (select 1 from public.cheers c where c.from_user = p.id and c.to_user = auth.uid())
      or exists (select 1 from public.follows x where x.follower = p.id and x.followee = auth.uid()) or public.is_public(p.id))
$$;

-- Photos de séance : lisibles seulement par qui voit la ligne (corrige aussi la photo d'une séance passée en « Moi »).
drop policy if exists "fil : lire les miennes et celles de mes amis" on storage.objects;
drop policy if exists "fil : lire celles des lignes que je vois" on storage.objects;
create policy "fil : lire celles des lignes que je vois" on storage.objects for select to authenticated
  using (bucket_id = 'feed' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_read_photo((storage.foldername(name))[1], storage.filename(name))));

revoke execute on function public.clean_text(text), public.blocked_with(uuid), public.is_public(uuid), public.i_am_adult(), public.sees_public(uuid, jsonb),
  public.set_public(boolean, boolean, text, boolean), public.follow(uuid), public.unfollow(uuid), public.drop_follower(uuid), public.blocks_unfollow(),
  public.public_feed(text, timestamptz), public.public_people(int), public.public_names(uuid[]), public.can_read_event(bigint), public.can_read_photo(text, text) from public, anon, authenticated;
grant execute on function public.blocked_with(uuid), public.is_public(uuid), public.i_am_adult(), public.sees_public(uuid, jsonb), public.clean_text(text),
  public.set_public(boolean, boolean, text, boolean), public.follow(uuid), public.unfollow(uuid), public.drop_follower(uuid),
  public.public_feed(text, timestamptz), public.public_people(int), public.public_names(uuid[]), public.set_event_vis(text, text),
  public.cheer(bigint, text), public.add_comment(bigint, text), public.sees_event(uuid, jsonb), public.can_read_event(bigint), public.can_read_photo(text, text) to authenticated;

-- v0.9.49 (suite) : les réactions et commentaires des séances publiques ne se lisent que séance par séance
-- (public_extras), pour que l'actualisation du fil des amis ne télécharge pas ceux de tout le monde.
create or replace function public.can_read_event_f(p_event bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.feed f where f.id = p_event and public.sees_event(f.user_id, f.data))
$$;
drop policy if exists "lire les commentaires" on public.comments;
create policy "lire les commentaires" on public.comments for select to authenticated
  using (user_id = auth.uid() or to_user = auth.uid() or public.can_read_event_f(event_id));
drop policy if exists "lire les encouragements" on public.cheers;
create policy "lire les encouragements" on public.cheers for select to authenticated
  using (to_user = auth.uid() or from_user = auth.uid() or public.is_friend(to_user) or public.shares_guild(to_user));
create or replace function public.public_extras(p_events bigint[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ev as (select f.id from public.feed f where f.id = any (p_events[1:40]) and public.sees_public(f.user_id, f.data))
  select jsonb_build_object(
    'cheers', coalesce((select jsonb_agg(jsonb_build_object('event_id', c.event_id, 'from_user', c.from_user, 'to_user', c.to_user, 'kind', c.kind, 'created_at', c.created_at))
      from public.cheers c where c.event_id in (select id from ev) and not public.blocked_with(c.from_user)), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'event_id', c.event_id, 'user_id', c.user_id, 'to_user', c.to_user, 'body', c.body, 'created_at', c.created_at) order by c.created_at)
      from public.comments c where c.event_id in (select id from ev) and not public.blocked_with(c.user_id)), '[]'::jsonb),
    'names', coalesce((select jsonb_object_agg(p.id, p.name) from public.profiles p where p.id in
      (select from_user from public.cheers where event_id in (select id from ev) union select user_id from public.comments where event_id in (select id from ev))), '{}'::jsonb))
$$;
revoke execute on function public.can_read_event_f(bigint), public.public_extras(bigint[]) from public, anon, authenticated;
grant execute on function public.can_read_event_f(bigint), public.public_extras(bigint[]) to authenticated;

-- =========================================================
-- v0.9.50 : derniers préparatifs du fil public. Fiche d'un profil public, mes abonnés et abonnements,
-- signalements précis (commentaire, séance, profil) et outil de modération pour l'équipe de Forme (table admins).
-- =========================================================
alter table public.reports add column if not exists kind text not null default 'profile' check (kind in ('profile', 'guild', 'comment', 'post'));
alter table public.reports add column if not exists ref bigint;                         -- id du commentaire ou de la ligne du fil
alter table public.reports add column if not exists status text not null default 'open' check (status in ('open', 'done', 'dismissed'));
alter table public.reports add column if not exists handled_at timestamptz;
create index if not exists reports_open on public.reports (status, created_at);
alter table public.profiles add column if not exists pub_ban_until timestamptz;        -- profil public suspendu par la modération

-- L'équipe de Forme : ajoutée à la main dans l'éditeur SQL (insert into public.admins values ('<id du compte>')).
create table if not exists public.admins (user_id uuid primary key references public.profiles (id) on delete cascade);
alter table public.admins enable row level security;   -- aucune règle : illisible par l'API
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Un profil suspendu n'est plus public.
create or replace function public.is_public(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = other and pub and adult and handle is not null and (pub_ban_until is null or pub_ban_until < now()))
$$;

-- Signaler un commentaire, une séance ou un profil (10 par jour). L'auteur est retrouvé par le serveur.
create or replace function public.report_item(p_kind text, p_ref bigint, p_target uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); who uuid := p_target;
begin
  if p_kind not in ('comment', 'post', 'profile') then raise exception 'bad_data'; end if;
  if (select count(*) from public.reports where reporter = me and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many'; end if;
  if p_kind = 'comment' then select user_id into who from public.comments where id = p_ref; end if;
  if p_kind = 'post' then select user_id into who from public.feed where id = p_ref; end if;
  if who is null or who = me then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.reports where reporter = me and kind = p_kind and coalesce(ref, 0) = coalesce(p_ref, 0) and target = who) then return; end if;
  insert into public.reports (reporter, target, kind, ref, reason) values (me, who, p_kind, p_ref, left(coalesce(p_reason, ''), 200));
end $$;

-- Un commentaire signalé par 3 personnes disparaît du fil public en attendant la modération.
create or replace function public.public_extras(p_events bigint[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ev as (select f.id from public.feed f where f.id = any (p_events[1:40]) and public.sees_public(f.user_id, f.data)),
  hidden as (select ref from public.reports where kind = 'comment' and status = 'open' group by ref having count(distinct reporter) >= 3)
  select jsonb_build_object(
    'cheers', coalesce((select jsonb_agg(jsonb_build_object('event_id', c.event_id, 'from_user', c.from_user, 'to_user', c.to_user, 'kind', c.kind, 'created_at', c.created_at))
      from public.cheers c where c.event_id in (select id from ev) and not public.blocked_with(c.from_user)), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'event_id', c.event_id, 'user_id', c.user_id, 'to_user', c.to_user, 'body', c.body, 'created_at', c.created_at) order by c.created_at)
      from public.comments c where c.event_id in (select id from ev) and not public.blocked_with(c.user_id) and c.id not in (select ref from hidden where ref is not null)), '[]'::jsonb),
    'names', coalesce((select jsonb_object_agg(p.id, p.name) from public.profiles p where p.id in
      (select from_user from public.cheers where event_id in (select id from ev) union select user_id from public.comments where event_id in (select id from ev))), '{}'::jsonb))
$$;

-- Un compte suspendu ne commente plus chez les inconnus.
create or replace function public.add_comment(p_event bigint, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; d jsonb; txt text; new_id bigint; stranger boolean;
begin
  select user_id, data into owner, d from public.feed where id = p_event;
  if owner is null then raise exception 'not_allowed'; end if;
  stranger := not public.sees_event(owner, d);
  if stranger and not public.sees_public(owner, d) then raise exception 'not_allowed'; end if;
  if stranger and not coalesce((select strangers_cm from public.profiles where id = owner), true) then raise exception 'closed'; end if;
  if stranger and exists (select 1 from public.profiles where id = me and pub_ban_until > now()) then raise exception 'suspended'; end if;
  if public.blocked_with(owner) then raise exception 'not_allowed'; end if;
  txt := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(txt) not between 1 and 140 or txt ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if not public.clean_text(txt) then raise exception 'bad_words'; end if;
  if (select count(*) from public.comments where user_id = me and created_at > now() - interval '1 day') >= 50 then raise exception 'too_many'; end if;
  if stranger and (select count(*) from public.comments c join public.feed f on f.id = c.event_id
      where c.user_id = me and c.created_at > now() - interval '1 day' and not public.sees_event(f.user_id, f.data)) >= 20 then raise exception 'too_many'; end if;
  if (select count(*) from public.comments where event_id = p_event) >= 100 then raise exception 'too_many'; end if;
  insert into public.comments (event_id, user_id, to_user, body) values (p_event, me, owner, txt) returning id into new_id;
  return new_id;
end $$;

-- Un compte suspendu ne repasse pas en public avant la fin de la suspension.
create or replace function public.set_public(p_adult boolean, p_pub boolean, p_handle text, p_strangers_cm boolean) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); h text := nullif(lower(btrim(coalesce(p_handle, ''))), ''); r public.profiles;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if h is not null and h !~ '^[a-z0-9_.]{3,20}$' then raise exception 'bad_handle'; end if;
  if h is not null and not public.clean_text(replace(replace(h, '_', ' '), '.', ' ')) then raise exception 'bad_handle'; end if;
  if coalesce(p_pub, false) and not coalesce(p_adult, false) then raise exception 'adult_only'; end if;
  if coalesce(p_pub, false) and h is null and (select handle from public.profiles where id = me) is null then raise exception 'bad_handle'; end if;
  if coalesce(p_pub, false) and exists (select 1 from public.profiles where id = me and pub_ban_until > now()) then raise exception 'suspended'; end if;
  begin
    update public.profiles set adult = coalesce(p_adult, false), pub = coalesce(p_pub, false) and coalesce(p_adult, false),
      handle = coalesce(h, handle), strangers_cm = coalesce(p_strangers_cm, true) where id = me;
  exception when unique_violation then raise exception 'handle_taken';
  end;
  if not coalesce(p_adult, false) then delete from public.follows where follower = me or followee = me; end if;
  update public.feed set data = data || '{"v":"a"}' where user_id = me and data ->> 'v' = 'p' and not public.is_public(me);
  select * into r from public.profiles where id = me;
  return r;
end $$;

-- Fiche d'un profil public : prénom, nom public, abonnés, régularité (jamais de charges), ses séances publiques des 30 derniers jours.
create or replace function public.public_profile(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.i_am_adult() or public.blocked_with(p_user) or not (public.is_public(p_user) or p_user = auth.uid()) then null else
  (select jsonb_build_object('id', p.id, 'name', p.name, 'handle', p.handle,
    'followers', (select count(*) from public.follows where followee = p.id),
    'following', (select count(*) from public.follows where follower = p.id),
    'i_follow', exists (select 1 from public.follows where follower = auth.uid() and followee = p.id),
    'friend', public.is_friend(p.id),
    'sum', coalesce((select jsonb_build_object('m28', s.data -> 'm28', 'ws', s.data -> 'ws', 'lp', s.data -> 'lp', 'bd', s.data -> 'bd', 'total', s.data -> 'total') from public.summaries s where s.user_id = p.id), '{}'::jsonb),
    'events', coalesce((select jsonb_agg(x order by x ->> 'created_at' desc) from (select jsonb_build_object('id', f.id, 'user_id', f.user_id, 'kind', f.kind, 'data', f.data, 'created_at', f.created_at) x
      from public.feed f where f.user_id = p.id and f.data ->> 'v' = 'p' and f.kind in ('session', 'cardio') and f.created_at > now() - interval '30 days' order by f.created_at desc limit 20) t), '[]'::jsonb))
  from public.profiles p where p.id = p_user) end
$$;

-- Mes abonnés et mes abonnements (prénom et nom public seulement).
create or replace function public.my_follows() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'followers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'handle', p.handle, 'at', x.created_at,
        'i_follow', exists (select 1 from public.follows y where y.follower = auth.uid() and y.followee = p.id)) order by x.created_at desc)
      from public.follows x join public.profiles p on p.id = x.follower where x.followee = auth.uid()), '[]'::jsonb),
    'following', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'handle', p.handle, 'at', x.created_at) order by x.created_at desc)
      from public.follows x join public.profiles p on p.id = x.followee where x.follower = auth.uid()), '[]'::jsonb))
$$;

-- Modération (équipe de Forme seulement) : la file des signalements ouverts, avec ce qui est signalé.
create or replace function public.mod_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'ref', r.ref, 'reason', r.reason, 'at', r.created_at,
      'target', r.target, 'name', p.name, 'handle', p.handle, 'pub', p.pub, 'ban', p.pub_ban_until,
      'n', (select count(distinct r2.reporter) from public.reports r2 where r2.status = 'open' and r2.target = r.target and r2.kind = r.kind and coalesce(r2.ref, 0) = coalesce(r.ref, 0)),
      'past', (select count(*) from public.reports r3 where r3.target = r.target and r3.status = 'done'),
      'body', case when r.kind = 'comment' then (select body from public.comments where id = r.ref) end,
      'post', case when r.kind = 'post' then (select data ->> 'n' from public.feed where id = r.ref) end) order by r.created_at)
    from public.reports r left join public.profiles p on p.id = r.target where r.status = 'open'
      and r.id = (select min(r4.id) from public.reports r4 where r4.status = 'open' and r4.target is not distinct from r.target and r4.kind = r.kind and coalesce(r4.ref, 0) = coalesce(r.ref, 0))
    ), '[]'::jsonb);
end $$;
-- p_action : 'dismiss' (rien à faire), 'remove' (supprime le commentaire, ou remet la séance en « Amis et clubs »),
-- 'suspend' (retire aussi : profil public coupé 30 jours, plus de commentaires chez les inconnus). Tous les signalements identiques sont clos.
create or replace function public.mod_action(p_report bigint, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  if p_action not in ('dismiss', 'remove', 'suspend') then raise exception 'bad_data'; end if;
  select * into r from public.reports where id = p_report;
  if r.id is null then raise exception 'gone'; end if;
  if p_action in ('remove', 'suspend') then
    if r.kind = 'comment' then delete from public.comments where id = r.ref; end if;
    if r.kind = 'post' then update public.feed set data = data || '{"v":"a"}' where id = r.ref and data ->> 'v' = 'p'; end if;
    if r.kind = 'profile' and p_action = 'remove' then update public.profiles set handle = null, pub = false where id = r.target; end if;
  end if;
  if p_action = 'suspend' then
    update public.profiles set pub = false, pub_ban_until = now() + interval '30 days' where id = r.target;
    update public.feed set data = data || '{"v":"a"}' where user_id = r.target and data ->> 'v' = 'p';
  end if;
  update public.reports set status = case when p_action = 'dismiss' then 'dismissed' else 'done' end, handled_at = now()
    where status = 'open' and target is not distinct from r.target and kind = r.kind and coalesce(ref, 0) = coalesce(r.ref, 0);
  delete from public.reports where status <> 'open' and handled_at < now() - interval '1 year';   -- gardés un an après traitement
end $$;

revoke execute on function public.is_admin(), public.report_item(text, bigint, uuid, text), public.public_profile(uuid), public.my_follows(),
  public.mod_queue(), public.mod_action(bigint, text) from public, anon, authenticated;
grant execute on function public.is_admin(), public.report_item(text, bigint, uuid, text), public.public_profile(uuid), public.my_follows(),
  public.mod_queue(), public.mod_action(bigint, text), public.public_extras(bigint[]), public.add_comment(bigint, text),
  public.set_public(boolean, boolean, text, boolean) to authenticated;

-- =========================================================
-- v0.9.52 : miniature des photos de séance (« <u>_t.jpg », ~480 px) : lisible par les mêmes personnes que la photo.
-- =========================================================
create or replace function public.can_read_photo(p_owner text, p_file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.feed f where f.user_id::text = p_owner and f.data ->> 'u' = regexp_replace(split_part(p_file, '.', 1), '_t$', '')
    and (public.sees_event(f.user_id, f.data) or public.sees_public(f.user_id, f.data)))
$$;

-- =========================================================
-- v0.9.53 : profil enrichi. Photo de profil (espace « avatars »), bio, objectif montré sur choix, vitrine de 3 badges.
-- Vu par ceux qui voient déjà le profil (amis, demandes, clubs, défis) et, si le profil est public, par les adultes.
-- =========================================================
alter table public.profiles add column if not exists bio text not null default '' check (char_length(bio) <= 140 and bio !~ '[<>[:cntrl:]]');
alter table public.profiles add column if not exists av text not null default '' check (av in ('', 'lumi', 'photo'));   -- '' = initiale
alter table public.profiles add column if not exists av_v int not null default 0;                                        -- version de la photo (cache)
alter table public.profiles add column if not exists show_goal boolean not null default false;
alter table public.profiles add column if not exists goal text not null default '' check (goal ~ '^[a-z]{0,12}$');
alter table public.profiles add column if not exists per_week smallint not null default 0 check (per_week between 0 and 14);
alter table public.profiles add column if not exists showcase text[] not null default '{}' check (cardinality(showcase) <= 3 and array_to_string(showcase, ',') ~ '^([a-z0-9]{1,8}(,|$))*$');

-- Tout le profil d'un coup : nom, bio, avatar, objectif, vitrine. p_new_photo : une nouvelle photo vient d'être envoyée.
create or replace function public.set_profile_card(p_name text, p_bio text, p_av text, p_new_photo boolean, p_show_goal boolean, p_goal text, p_per_week int, p_showcase text[]) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); n text := btrim(coalesce(p_name, '')); b text := btrim(regexp_replace(coalesce(p_bio, ''), '\s+', ' ', 'g')); r public.profiles;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if char_length(n) not between 1 and 20 or n ~ '[<>[:cntrl:]]' then raise exception 'bad_name'; end if;
  if not public.clean_text(n) then raise exception 'bad_words'; end if;
  if char_length(b) > 140 or b ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if b <> '' and not public.clean_text(b) then raise exception 'bad_words'; end if;
  if coalesce(p_av, '') not in ('', 'lumi', 'photo') then raise exception 'bad_data'; end if;
  if cardinality(coalesce(p_showcase, '{}')) > 3 then raise exception 'bad_data'; end if;
  update public.profiles set name = n, bio = b, av = coalesce(p_av, ''),
    av_v = case when coalesce(p_av, '') = 'photo' and coalesce(p_new_photo, false) then av_v + 1 else av_v end,
    show_goal = coalesce(p_show_goal, false), goal = case when coalesce(p_show_goal, false) then left(coalesce(p_goal, ''), 12) else '' end,
    per_week = case when coalesce(p_show_goal, false) then least(greatest(coalesce(p_per_week, 0), 0), 14) else 0 end,
    showcase = coalesce(p_showcase, '{}')
  where id = me;
  select * into r from public.profiles where id = me;
  return r;
end $$;

-- Photo de profil lisible par : moi, ceux qui voient mon profil, et les adultes si mon profil est public ; jamais si on s'est bloqués.
create or replace function public.can_read_avatar(p_owner text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id::text = p_owner and p.av = 'photo' and not public.blocked_with(p.id)
    and (public.can_see_profile(p.id) or (public.is_public(p.id) and public.i_am_adult())))
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 262144, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "avatars : lire" on storage.objects;
drop policy if exists "avatars : ajouter la mienne" on storage.objects;
drop policy if exists "avatars : remplacer la mienne" on storage.objects;
drop policy if exists "avatars : supprimer la mienne" on storage.objects;
create policy "avatars : lire" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_read_avatar((storage.foldername(name))[1])));
create policy "avatars : ajouter la mienne" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars : remplacer la mienne" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars : supprimer la mienne" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Fil public et profils à suivre : l'avatar en plus (le type de retour change : on recrée).
drop function if exists public.public_feed(text, timestamptz);
create function public.public_feed(p_mode text, p_before timestamptz default null) returns table
  (id bigint, user_id uuid, kind text, data jsonb, created_at timestamptz, name text, handle text, followers bigint, following boolean, av text, av_v int)
language sql stable security definer set search_path = '' as $$
  select f.id, f.user_id, f.kind, f.data, f.created_at, p.name, p.handle,
    (select count(*) from public.follows x where x.followee = f.user_id),
    exists (select 1 from public.follows x where x.follower = auth.uid() and x.followee = f.user_id), p.av, p.av_v
  from public.feed f join public.profiles p on p.id = f.user_id
  where public.i_am_adult() and f.data ->> 'v' = 'p' and p.pub and p.adult and p.handle is not null
    and f.kind in ('session', 'cardio') and f.created_at > now() - interval '14 days' and f.created_at < coalesce(p_before, now() + interval '1 minute')
    and f.user_id <> auth.uid() and not public.blocked_with(f.user_id)
    and (p_mode = 'discover' or exists (select 1 from public.follows x where x.follower = auth.uid() and x.followee = f.user_id))
  order by f.created_at desc limit 30
$$;
drop function if exists public.public_people(int);
create function public.public_people(p_limit int default 12) returns table
  (id uuid, name text, handle text, followers bigint, following boolean, sum jsonb, av text, av_v int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.handle, (select count(*) from public.follows x where x.followee = p.id),
    exists (select 1 from public.follows x where x.follower = auth.uid() and x.followee = p.id),
    coalesce((select jsonb_build_object('m28', s.data -> 'm28', 'ws', s.data -> 'ws', 'lp', s.data -> 'lp') from public.summaries s where s.user_id = p.id), '{}'::jsonb),
    p.av, p.av_v
  from public.profiles p
  where public.i_am_adult() and p.pub and p.adult and p.handle is not null and p.id <> auth.uid() and not public.blocked_with(p.id)
  order by coalesce((select (s.data ->> 'm28')::int from public.summaries s where s.user_id = p.id), 0) desc, p.created_at
  limit least(greatest(coalesce(p_limit, 12), 1), 50)
$$;

-- Fiche publique : bio, avatar, vitrine, objectif (s'il est montré), date d'arrivée.
create or replace function public.public_profile(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.i_am_adult() or public.blocked_with(p_user) or not (public.is_public(p_user) or p_user = auth.uid()) then null else
  (select jsonb_build_object('id', p.id, 'name', p.name, 'handle', p.handle, 'bio', p.bio, 'av', p.av, 'av_v', p.av_v, 'showcase', to_jsonb(p.showcase),
    'goal', case when p.show_goal then p.goal else '' end, 'per_week', case when p.show_goal then p.per_week else 0 end, 'since', p.created_at,
    'followers', (select count(*) from public.follows where followee = p.id),
    'following', (select count(*) from public.follows where follower = p.id),
    'i_follow', exists (select 1 from public.follows where follower = auth.uid() and followee = p.id),
    'friend', public.is_friend(p.id),
    'sum', coalesce((select jsonb_build_object('m28', s.data -> 'm28', 'ws', s.data -> 'ws', 'lp', s.data -> 'lp', 'bd', s.data -> 'bd', 'total', s.data -> 'total') from public.summaries s where s.user_id = p.id), '{}'::jsonb),
    'events', coalesce((select jsonb_agg(x order by x ->> 'created_at' desc) from (select jsonb_build_object('id', f.id, 'user_id', f.user_id, 'kind', f.kind, 'data', f.data, 'created_at', f.created_at) x
      from public.feed f where f.user_id = p.id and f.data ->> 'v' = 'p' and f.kind in ('session', 'cardio') and f.created_at > now() - interval '30 days' order by f.created_at desc limit 20) t), '[]'::jsonb))
  from public.profiles p where p.id = p_user) end
$$;

-- Modération : retirer un profil efface aussi la bio et masque la photo (plus lisible par personne d'autre).
create or replace function public.mod_action(p_report bigint, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  if p_action not in ('dismiss', 'remove', 'suspend') then raise exception 'bad_data'; end if;
  select * into r from public.reports where id = p_report;
  if r.id is null then raise exception 'gone'; end if;
  if p_action in ('remove', 'suspend') then
    if r.kind = 'comment' then delete from public.comments where id = r.ref; end if;
    if r.kind = 'post' then update public.feed set data = data || '{"v":"a"}' where id = r.ref and data ->> 'v' = 'p'; end if;
    if r.kind = 'profile' then update public.profiles set handle = case when p_action = 'remove' then null else handle end, pub = false, bio = '', av = case when av = 'photo' then '' else av end where id = r.target; end if;
  end if;
  if p_action = 'suspend' then
    update public.profiles set pub = false, pub_ban_until = now() + interval '30 days' where id = r.target;
    update public.feed set data = data || '{"v":"a"}' where user_id = r.target and data ->> 'v' = 'p';
  end if;
  update public.reports set status = case when p_action = 'dismiss' then 'dismissed' else 'done' end, handled_at = now()
    where status = 'open' and target is not distinct from r.target and kind = r.kind and coalesce(ref, 0) = coalesce(r.ref, 0);
  delete from public.reports where status <> 'open' and handled_at < now() - interval '1 year';   -- gardés un an après traitement
end $$;

revoke execute on function public.set_profile_card(text, text, text, boolean, boolean, text, int, text[]), public.can_read_avatar(text),
  public.public_feed(text, timestamptz), public.public_people(int) from public, anon, authenticated;
grant execute on function public.set_profile_card(text, text, text, boolean, boolean, text, int, text[]), public.can_read_avatar(text),
  public.public_feed(text, timestamptz), public.public_people(int) to authenticated;

-- v0.9.53 (suite) : la modération voit la bio et la photo d'un profil signalé ; l'équipe peut lire la photo.
create or replace function public.can_read_avatar(p_owner text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id::text = p_owner and p.av = 'photo'
    and (public.is_admin() or (not public.blocked_with(p.id) and (public.can_see_profile(p.id) or (public.is_public(p.id) and public.i_am_adult())))))
$$;
create or replace function public.mod_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'ref', r.ref, 'reason', r.reason, 'at', r.created_at,
      'target', r.target, 'name', p.name, 'handle', p.handle, 'pub', p.pub, 'ban', p.pub_ban_until,
      'n', (select count(distinct r2.reporter) from public.reports r2 where r2.status = 'open' and r2.target = r.target and r2.kind = r.kind and coalesce(r2.ref, 0) = coalesce(r.ref, 0)),
      'past', (select count(*) from public.reports r3 where r3.target = r.target and r3.status = 'done'),
      'body', case when r.kind = 'comment' then (select body from public.comments where id = r.ref) end,
      'post', case when r.kind = 'post' then (select data ->> 'n' from public.feed where id = r.ref) end,
      'bio', case when r.kind = 'profile' then p.bio end, 'av', case when r.kind = 'profile' then p.av end, 'av_v', p.av_v) order by r.created_at)
    from public.reports r left join public.profiles p on p.id = r.target where r.status = 'open'
      and r.id = (select min(r4.id) from public.reports r4 where r4.status = 'open' and r4.target is not distinct from r.target and r4.kind = r.kind and coalesce(r4.ref, 0) = coalesce(r.ref, 0))
    ), '[]'::jsonb);
end $$;

-- =========================================================
-- v0.9.55 : niveau de force (remplace le rang à l'écran)
-- lvl : niveau public (0 Bronze … 5 Élite), posé seulement si la personne le montre « à tous » ; null sinon.
-- Les amis le reçoivent dans le résumé (clé lv), seulement s'il est montré aux amis.
-- =========================================================
alter table public.profiles add column if not exists lvl smallint check (lvl between 0 and 5);

create or replace function public.set_level(p_lv int) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if me is null then raise exception 'not_allowed'; end if;
  update public.profiles set lvl = case when p_lv between 0 and 5 and adult then p_lv end where id = me;
end $$;
revoke execute on function public.set_level(int) from public, anon, authenticated;
grant execute on function public.set_level(int) to authenticated;

create or replace function public.put_summary(p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); clean jsonb;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad_data'; end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into clean from jsonb_each(p_data)
    where key = any (array['lv', 'lp', 'total', 'm28', 'ws', 'rec', 'bd', 'last', 'pw', 'wk', 'w0', 'bl']);
  -- wk : séances par semaine (10 semaines au plus), pour les séries à deux et le classement de la semaine
  if clean ? 'wk' and (jsonb_typeof(clean -> 'wk') is distinct from 'array' or jsonb_array_length(clean -> 'wk') > 10) then clean := clean - 'wk'; end if;
  -- bl : badges gagnés (v0.9.16, 40 au plus), pour la fiche ami
  if clean ? 'bl' and (jsonb_typeof(clean -> 'bl') is distinct from 'array' or jsonb_array_length(clean -> 'bl') > 40) then clean := clean - 'bl'; end if;
  if pg_column_size(clean) > 4000 then raise exception 'too_big'; end if;
  insert into public.summaries (user_id, data, updated_at) values (me, clean, now())
    on conflict (user_id) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.public_profile(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.i_am_adult() or public.blocked_with(p_user) or not (public.is_public(p_user) or p_user = auth.uid()) then null else
  (select jsonb_build_object('id', p.id, 'name', p.name, 'handle', p.handle, 'bio', p.bio, 'av', p.av, 'av_v', p.av_v, 'showcase', to_jsonb(p.showcase),
    'goal', case when p.show_goal then p.goal else '' end, 'per_week', case when p.show_goal then p.per_week else 0 end, 'since', p.created_at, 'lvl', case when p.adult then p.lvl end,
    'followers', (select count(*) from public.follows where followee = p.id),
    'following', (select count(*) from public.follows where follower = p.id),
    'i_follow', exists (select 1 from public.follows where follower = auth.uid() and followee = p.id),
    'friend', public.is_friend(p.id),
    'sum', coalesce((select jsonb_build_object('m28', s.data -> 'm28', 'ws', s.data -> 'ws', 'lp', s.data -> 'lp', 'bd', s.data -> 'bd', 'total', s.data -> 'total') from public.summaries s where s.user_id = p.id), '{}'::jsonb),
    'events', coalesce((select jsonb_agg(x order by x ->> 'created_at' desc) from (select jsonb_build_object('id', f.id, 'user_id', f.user_id, 'kind', f.kind, 'data', f.data, 'created_at', f.created_at) x
      from public.feed f where f.user_id = p.id and f.data ->> 'v' = 'p' and f.kind in ('session', 'cardio') and f.created_at > now() - interval '30 days' order by f.created_at desc limit 20) t), '[]'::jsonb))
  from public.profiles p where p.id = p_user) end
$$;

-- v0.9.62 : « Effacer » (repartir de zéro en gardant son compte) : retirer d'un coup toutes mes lignes du fil.
-- Les commentaires reçus sur ces lignes partent avec elles (on delete cascade) ; les photos sont retirées par l'app.
create or replace function public.delete_my_feed() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  delete from public.feed where user_id = me;
end $$;
revoke execute on function public.delete_my_feed() from public, anon, authenticated;
grant execute on function public.delete_my_feed() to authenticated;

/* =========================================================
   v0.9.69 · Durcissement (audit de sécurité)
   - post_event, duo_invite, put_summary : aucun « < » ou « > » (pas de code injectable), chiffres vraiment numériques ;
   - put_challenge : reprendre un défi existant passe par les règles de join_challenge (duel réservé, places, défi fini) ;
   - set_score : plus de score après la fin du défi, valeurs bornées selon le type et la durée ;
   - prénom, nom de club, nom de défi : filtre des mots interdits (clean_text) ;
   - log_error : quota par heure plus petit pour un même écran, pour qu'un seul envoyeur ne fasse pas taire les autres.
   Rejouer le fichier entier : ces définitions remplacent les précédentes et gardent leurs droits d'appel.
   ========================================================= */
create or replace function public.safe_json(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and jsonb_typeof(p) = 'object' and position('<' in p::text) = 0 and position('>' in p::text) = 0
    and not exists (select 1 from jsonb_each(p) j where j.key in ('min', 'sets', 'rec', 'km', 'lv', 's', 'm28', 'ws', 'total', 'pw', 'lp', 'w0')
      and jsonb_typeof(j.value) not in ('number', 'null'))
$$;
revoke execute on function public.safe_json(jsonb) from public, anon, authenticated;

create or replace function public.post_event(p_kind text, p_data jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); new_id bigint;
begin
  if p_kind not in ('session', 'cardio', 'rank', 'badge', 'challenge') then raise exception 'bad_data'; end if;
  if not public.safe_json(coalesce(p_data, '{}'::jsonb)) then raise exception 'bad_data'; end if;
  if pg_column_size(p_data) >= 1000 then raise exception 'too_big'; end if;
  if (select count(*) from public.feed where user_id = me and created_at > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  delete from public.feed where user_id = me and created_at < now() - interval '90 days';
  insert into public.feed (user_id, kind, data) values (me, p_kind, coalesce(p_data, '{}'::jsonb)) returning id into new_id;
  return new_id;
end $$;

create or replace function public.duo_invite(p_other uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); clean jsonb;
begin
  if not public.is_friend(p_other) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.nudges where from_user = me and to_user = p_other and kind = 'duo' and created_at > now() - interval '20 hours') then raise exception 'too_many'; end if;
  if not public.safe_json(p_data) then raise exception 'bad_data'; end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into clean from jsonb_each(p_data) where key = any (array['n', 'ex']);
  if clean ? 'n' and jsonb_typeof(clean -> 'n') <> 'string' then clean := clean - 'n'; end if;
  if clean ? 'ex' and jsonb_typeof(clean -> 'ex') <> 'array' then clean := clean - 'ex'; end if;
  if pg_column_size(clean) >= 1000 then raise exception 'too_big'; end if;
  delete from public.nudges where created_at < now() - interval '30 days' and (from_user = me or to_user = me);
  insert into public.nudges (from_user, to_user, kind, data) values (me, p_other, 'duo', clean);
end $$;

create or replace function public.put_summary(p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); clean jsonb;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if not public.safe_json(p_data) then raise exception 'bad_data'; end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into clean from jsonb_each(p_data)
    where key = any (array['lv', 'lp', 'total', 'm28', 'ws', 'rec', 'bd', 'last', 'pw', 'wk', 'w0', 'bl']);
  if clean ? 'wk' and (jsonb_typeof(clean -> 'wk') is distinct from 'array' or jsonb_array_length(clean -> 'wk') > 10) then clean := clean - 'wk'; end if;
  if clean ? 'bl' and (jsonb_typeof(clean -> 'bl') is distinct from 'array' or jsonb_array_length(clean -> 'bl') > 40) then clean := clean - 'bl'; end if;
  if pg_column_size(clean) > 4000 then raise exception 'too_big'; end if;
  insert into public.summaries (user_id, data, updated_at) values (me, clean, now())
    on conflict (user_id) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.put_challenge(p_id text, p_t text, p_g numeric, p_s date, p_e date, p_n text, p_x text, p_team boolean default false, p_guild uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  -- défi qui existe déjà et qui n'est pas le mien : mêmes règles que pour le rejoindre
  if exists (select 1 from public.challenges where id = p_id and owner is distinct from me) then perform public.join_challenge(p_id); return; end if;
  if (select count(*) from public.challenge_members where user_id = me) >= 50 then raise exception 'too_many'; end if;
  p_n := btrim(coalesce(p_n, ''));
  if char_length(p_n) not between 1 and 60 or p_n ~ '[<>[:cntrl:]]' or not public.clean_text(p_n) then raise exception 'bad_name'; end if;
  if coalesce(p_x, '') ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if p_t not in ('s', 'v', 'l', 'c', 'p') or p_s is null or p_e is null or p_e < p_s or p_e - p_s > 400 then raise exception 'bad_data'; end if;
  if p_guild is not null and not exists (select 1 from public.challenges where id = p_id) then
    if not public.in_guild(p_guild) then raise exception 'not_allowed'; end if;
    if exists (select 1 from public.challenges where guild = p_guild and e >= current_date) then raise exception 'club_busy'; end if;
  end if;
  insert into public.challenges (id, owner, t, g, s, e, n, x, team, guild)
    values (p_id, me, p_t, p_g, p_s, p_e, p_n, btrim(coalesce(p_x, '')), coalesce(p_team, false) or p_guild is not null, p_guild)
    on conflict (id) do nothing;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
end $$;

create or replace function public.set_score(p_id text, p_value numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); c public.challenges; days int; cap numeric;
begin
  select * into c from public.challenges where id = p_id;
  if c.id is null then return; end if;
  if current_date > c.e + 1 then raise exception 'challenge_over'; end if;   -- un jour de marge pour les séances notées tard
  days := greatest(1, least(current_date, c.e) - c.s + 1);
  cap := case c.t when 's' then days            -- une séance par jour au plus (comme dans l'app)
                  when 'c' then days * 600      -- 10 h de cardio par jour au plus
                  when 'p' then 100             -- duel : un pourcentage
                  when 'l' then 200             -- progression de force en %
                  else 100000 end;
  update public.challenge_members set value = least(greatest(coalesce(p_value, 0), 0), cap), updated_at = now()
    where challenge_id = p_id and user_id = me;
end $$;

create or replace function public.set_profile(p_name text) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); r public.profiles;
begin
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 1 and 20 or p_name ~ '[<>[:cntrl:]]' then raise exception 'bad_name'; end if;
  if not public.clean_text(p_name) then raise exception 'bad_name'; end if;
  update public.profiles set name = p_name where id = me;
  while not found loop
    begin
      insert into public.profiles (id, name, code) values (me, p_name, public.new_code());
    exception when unique_violation then null;
    end;
    perform 1 from public.profiles where id = me;
  end loop;
  select * into r from public.profiles where id = me;
  return r;
end $$;

create or replace function public.create_guild(p_name text) returns public.guilds
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g public.guilds;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if (select count(*) from public.guild_members where user_id = me) >= 5 then raise exception 'too_many'; end if;
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 3 and 30 or p_name ~ '[<>[:cntrl:]]' or not public.clean_text(p_name) then raise exception 'bad_name'; end if;
  while g.id is null loop
    begin
      insert into public.guilds (name, code, owner) values (p_name, public.new_code(), me) returning * into g;
    exception when unique_violation then null;
    end;
  end loop;
  insert into public.guild_members (guild_id, user_id, role) values (g.id, me, 'owner');
  return g;
end $$;

create or replace function public.rename_guild(p_guild uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 3 and 30 or p_name ~ '[<>[:cntrl:]]' or not public.clean_text(p_name) then raise exception 'bad_name'; end if;
  update public.guilds set name = p_name where id = p_guild and owner = me;
  if not found then raise exception 'not_allowed'; end if;
end $$;

create or replace function public.log_error(p_app text, p_screen text, p_msg text, p_stack text, p_device text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.app_errors where at > now() - interval '1 hour') >= 300 then return; end if;
  -- un même message ne compte qu'une fois par heure : un seul envoyeur ne remplit plus le quota
  if exists (select 1 from public.app_errors where at > now() - interval '1 hour' and msg = left(coalesce(p_msg, ''), 500) and device = left(coalesce(p_device, ''), 60)) then return; end if;
  delete from public.app_errors where at < now() - interval '90 days';
  insert into public.app_errors (app, screen, msg, stack, device)
  values (left(coalesce(p_app, ''), 20), left(coalesce(p_screen, ''), 40), left(coalesce(p_msg, ''), 500), left(coalesce(p_stack, ''), 2000), left(coalesce(p_device, ''), 60));
end $$;

-- =========================================================
-- v0.9.74 : derniers points de sécurité de l'audit.
-- =========================================================

-- 1. Profils : seules les colonnes utiles à l'affichage se lisent. Le parrain (invited_by), la majorité déclarée (adult)
--    et la suspension par la modération (pub_ban_until) restent côté serveur ; l'app lit sa propre majorité par i_am_adult().
revoke select on public.profiles from authenticated;
grant select (id, name, code, pub, handle, strangers_cm, bio, av, av_v, show_goal, goal, per_week, showcase, lvl, created_at)
  on public.profiles to authenticated;

-- 2. Réactions et commentaires d'une séance publique : le prénom n'est donné que pour un profil public, une personne
--    que je vois déjà, ou l'auteur d'un commentaire (écrire sous une séance publique est un geste public).
--    Une simple réaction d'un profil privé reste « Quelqu'un ».
create or replace function public.public_extras(p_events bigint[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ev as (select f.id from public.feed f where f.id = any (p_events[1:40]) and public.sees_public(f.user_id, f.data)),
  hidden as (select ref from public.reports where kind = 'comment' and status = 'open' group by ref having count(distinct reporter) >= 3),
  ch as (select c.* from public.cheers c where c.event_id in (select id from ev) and not public.blocked_with(c.from_user)),
  cm as (select c.* from public.comments c where c.event_id in (select id from ev) and not public.blocked_with(c.user_id)
    and c.id not in (select ref from hidden where ref is not null))
  select jsonb_build_object(
    'cheers', coalesce((select jsonb_agg(jsonb_build_object('event_id', c.event_id, 'from_user', c.from_user, 'to_user', c.to_user, 'kind', c.kind, 'created_at', c.created_at)) from ch c), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'event_id', c.event_id, 'user_id', c.user_id, 'to_user', c.to_user, 'body', c.body, 'created_at', c.created_at) order by c.created_at) from cm c), '[]'::jsonb),
    'names', coalesce((select jsonb_object_agg(p.id, p.name) from public.profiles p where
      p.id in (select user_id from cm) or (p.id in (select from_user from ch) and (public.is_public(p.id) or public.can_see_profile(p.id)))), '{}'::jsonb))
$$;
revoke execute on function public.public_extras(bigint[]) from public, anon, authenticated;
grant execute on function public.public_extras(bigint[]) to authenticated;

-- 4. Purges de tout le monde, chaque nuit, et plus seulement quand la personne réécrit :
--    fil après 90 jours, relances après 30 jours, erreurs après 90 jours, signalements traités après un an.
create or replace function public.purge_old() returns void
language sql security definer set search_path = '' as $$
  delete from public.feed where created_at < now() - interval '90 days';
  delete from public.nudges where created_at < now() - interval '30 days';
  delete from public.app_errors where at < now() - interval '90 days';
  delete from public.reports where status <> 'open' and handled_at < now() - interval '1 year';
$$;
revoke execute on function public.purge_old() from public, anon, authenticated;

-- Programmée avec pg_cron (Supabase › Database › Extensions) s'il est disponible ; sinon, rien ne casse :
-- les purges à l'écriture restent, et « select public.purge_old(); » peut se lancer à la main.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('forme-purge', '17 3 * * *', 'select public.purge_old()');
exception when others then
  raise notice 'pg_cron indisponible : purge nocturne non programmée (%)', sqlerrm;
end $$;

-- =========================================================
-- v0.9.84 · Bravo à soi-même : comme dans la plupart des apps, on peut féliciter sa propre séance.
-- La cloche ne compte toujours que les bravos des autres (côté app).
-- =========================================================
create or replace function public.cheer(p_event bigint, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; d jsonb; was text;
begin
  select user_id, data into owner, d from public.feed where id = p_event;
  if owner is null or not public.sees_event(owner, d) then raise exception 'not_allowed'; end if;
  if p_kind not in ('bravo', 'force', 'feu') then raise exception 'bad_data'; end if;
  select kind into was from public.cheers where event_id = p_event and from_user = me;
  if was = p_kind then
    delete from public.cheers where event_id = p_event and from_user = me;
    return null;
  end if;
  if (select count(*) from public.cheers where from_user = me and created_at > now() - interval '1 day') >= 200 then raise exception 'too_many'; end if;
  insert into public.cheers (event_id, from_user, to_user, kind) values (p_event, me, owner, p_kind)
    on conflict (event_id, from_user) do update set kind = excluded.kind, created_at = now();
  return p_kind;
end $$;
revoke execute on function public.cheer(bigint, text) from public, anon;
grant execute on function public.cheer(bigint, text) to authenticated;

-- v0.9.87 · Médailles des défis dans le résumé vu par les amis (clé md : 12 au plus).
create or replace function public.put_summary(p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); clean jsonb;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  if not public.safe_json(p_data) then raise exception 'bad_data'; end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into clean from jsonb_each(p_data)
    where key = any (array['lv', 'lp', 'total', 'm28', 'ws', 'rec', 'bd', 'last', 'pw', 'wk', 'w0', 'bl', 'md']);
  if clean ? 'wk' and (jsonb_typeof(clean -> 'wk') is distinct from 'array' or jsonb_array_length(clean -> 'wk') > 10) then clean := clean - 'wk'; end if;
  if clean ? 'bl' and (jsonb_typeof(clean -> 'bl') is distinct from 'array' or jsonb_array_length(clean -> 'bl') > 40) then clean := clean - 'bl'; end if;
  if clean ? 'md' and (jsonb_typeof(clean -> 'md') is distinct from 'array' or jsonb_array_length(clean -> 'md') > 12) then clean := clean - 'md'; end if;
  if pg_column_size(clean) > 4000 then raise exception 'too_big'; end if;
  insert into public.summaries (user_id, data, updated_at) values (me, clean, now())
    on conflict (user_id) do update set data = excluded.data, updated_at = now();
end $$;
revoke execute on function public.put_summary(jsonb) from public, anon;
grant execute on function public.put_summary(jsonb) to authenticated;

-- =========================================================
-- v0.9.89 · Audit du 18 décembre : sécurité et confidentialité du social.
-- =========================================================

-- 1. Bloquer protège partout : plus de séances, de résumé ni de profil entre deux personnes qui se sont bloquées,
--    même dans un club ou un défi commun.
create or replace function public.sees_event(p_user uuid, p_data jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user = auth.uid() or (coalesce(p_data ->> 'v', 'a') <> 'm' and not public.blocked_with(p_user)
    and (public.is_friend(p_user) or (coalesce(p_data ->> 'v', 'a') in ('a', 'p') and public.shares_guild(p_user))))
$$;
create or replace function public.can_see_summary(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other = auth.uid() or (not public.blocked_with(other) and (public.is_friend(other) or public.shares_guild(other)))
$$;
create or replace function public.can_see_profile(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other = auth.uid() or (not public.blocked_with(other) and (
    exists (select 1 from public.friendships f where (f.a = auth.uid() and f.b = other) or (f.a = other and f.b = auth.uid()))
    or public.shares_guild(other) or public.shares_challenge(other)))
$$;

-- 2. Bravo : de nouveau possible sur une séance publique (perdu en v0.9.84), sur la sienne aussi, jamais entre bloqués.
create or replace function public.cheer(p_event bigint, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); owner uuid; d jsonb; was text;
begin
  select user_id, data into owner, d from public.feed where id = p_event;
  if owner is null or public.blocked_with(owner) or not (public.sees_event(owner, d) or public.sees_public(owner, d)) then raise exception 'not_allowed'; end if;
  if p_kind not in ('bravo', 'force', 'feu') then raise exception 'bad_data'; end if;
  select kind into was from public.cheers where event_id = p_event and from_user = me;
  if was = p_kind then
    delete from public.cheers where event_id = p_event and from_user = me;
    return null;
  end if;
  if (select count(*) from public.cheers where from_user = me and created_at > now() - interval '1 day') >= 200 then raise exception 'too_many'; end if;
  insert into public.cheers (event_id, from_user, to_user, kind) values (p_event, me, owner, p_kind)
    on conflict (event_id, from_user) do update set kind = excluded.kind, created_at = now();
  return p_kind;
end $$;
revoke execute on function public.cheer(bigint, text) from public, anon;
grant execute on function public.cheer(bigint, text) to authenticated;

-- 3. Le défi d'un club est réservé à ses membres (être ami avec le créateur ne suffit plus), en lecture comme pour y entrer.
create or replace function public.join_challenge(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); c public.challenges;
begin
  select * into c from public.challenges where id = p_id;
  if c.id is null then raise exception 'unknown_challenge'; end if;
  if c.e < current_date then raise exception 'challenge_over'; end if;
  if c.owner is distinct from me and (case when c.guild is not null then not public.in_guild(c.guild) else not public.is_friend(c.owner) end) then raise exception 'not_allowed'; end if;
  if c.owner is distinct from me and public.blocked_with(c.owner) then raise exception 'not_allowed'; end if;
  if c.t = 'p' and c.owner is distinct from me and c.x is distinct from me::text then raise exception 'not_allowed'; end if;
  if c.t = 'p' and (select count(*) from public.challenge_members where challenge_id = p_id and user_id <> me) >= 2 then raise exception 'full'; end if;
  if (select count(*) from public.challenge_members where challenge_id = p_id) >= 50 then raise exception 'full'; end if;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
end $$;
drop policy if exists "lire mes défis" on public.challenges;
create policy "lire mes défis" on public.challenges for select to authenticated
  using (owner = auth.uid() or public.in_challenge(id) or (guild is null and public.is_friend(owner)) or (guild is not null and public.in_guild(guild)));

-- 4. Titre de défi : 60 caractères comme la table (la fonction en acceptait 80 et l'envoi échouait sans rien dire) : corrigé plus haut.

-- 5. Retirer quelqu'un d'un club l'en écarte vraiment : il quitte les défis du club et ne peut plus revenir
--    (ni par l'ancien lien, ni par une invitation), sauf si le chef l'invite lui-même.
create table if not exists public.guild_bans (
  guild_id uuid not null references public.guilds (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (guild_id, user_id)
);
alter table public.guild_bans enable row level security;
create or replace function public.kick_member(p_guild uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if not exists (select 1 from public.guilds where id = p_guild and owner = me) then raise exception 'not_allowed'; end if;
  if p_user = me then raise exception 'not_allowed'; end if;
  delete from public.guild_members where guild_id = p_guild and user_id = p_user;
  delete from public.challenge_members m using public.challenges c where c.id = m.challenge_id and c.guild = p_guild and m.user_id = p_user;
  insert into public.guild_bans (guild_id, user_id) values (p_guild, p_user) on conflict do nothing;
end $$;
create or replace function public.join_guild(p_code text) returns public.guilds
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g public.guilds;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile'; end if;
  select * into g from public.guilds where code = upper(btrim(coalesce(p_code, '')));
  if g.id is null then raise exception 'unknown_code'; end if;
  if exists (select 1 from public.guild_members where guild_id = g.id and user_id = me) then return g; end if;
  if exists (select 1 from public.guild_bans where guild_id = g.id and user_id = me) then raise exception 'unknown_code'; end if;
  if (select count(*) from public.guild_members where user_id = me) >= 5 then raise exception 'too_many'; end if;
  if (select count(*) from public.guild_members where guild_id = g.id) >= 30 then raise exception 'full'; end if;
  insert into public.guild_members (guild_id, user_id) values (g.id, me);
  return g;
end $$;
create or replace function public.club_answer(p_id bigint, p_yes boolean) returns public.guilds
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); n public.nudges; g public.guilds;
begin
  select * into n from public.nudges where id = p_id and to_user = me and kind = 'club';
  if n.id is null then raise exception 'gone'; end if;
  delete from public.nudges where to_user = me and kind = 'club' and data ->> 'g' = n.data ->> 'g';
  if not coalesce(p_yes, false) then return null; end if;
  select * into g from public.guilds where id = (n.data ->> 'g')::uuid;
  if g.id is null or not exists (select 1 from public.guild_members where guild_id = g.id and user_id = n.from_user) then raise exception 'gone'; end if;
  if exists (select 1 from public.guild_members where guild_id = g.id and user_id = me) then return g; end if;
  -- écarté du club : seule une invitation du chef le fait revenir
  if exists (select 1 from public.guild_bans where guild_id = g.id and user_id = me) then
    if n.from_user is distinct from g.owner then raise exception 'gone'; end if;
    delete from public.guild_bans where guild_id = g.id and user_id = me;
  end if;
  if (select count(*) from public.guild_members where user_id = me) >= 5 then raise exception 'too_many'; end if;
  if (select count(*) from public.guild_members where guild_id = g.id) >= 30 then raise exception 'full'; end if;
  insert into public.guild_members (guild_id, user_id) values (g.id, me);
  return g;
end $$;

-- 6. Demande d'ami refusée : la même personne ne peut pas la renvoyer avant 30 jours (sans qu'elle sache qu'elle a été refusée).
create table if not exists public.friend_declines (
  a uuid not null references public.profiles (id) on delete cascade,   -- celui qui demandait
  b uuid not null references public.profiles (id) on delete cascade,   -- celui qui a refusé
  at timestamptz not null default now(),
  primary key (a, b)
);
alter table public.friend_declines enable row level security;
create or replace function public.respond_friend(p_other uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  if p_accept then
    update public.friendships set status = 'accepted' where a = p_other and b = me and status = 'pending';
    delete from public.friend_declines where a = p_other and b = me;
  else
    delete from public.friendships where a = p_other and b = me and status = 'pending';
    if found then
      insert into public.friend_declines (a, b) values (p_other, me) on conflict (a, b) do update set at = now();
    end if;
  end if;
end $$;
create or replace function public.request_friend(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); other uuid; other_name text;
begin
  select id, name into other, other_name from public.profiles where code = upper(btrim(coalesce(p_code, '')));
  if other is null then raise exception 'unknown_code'; end if;
  if other = me then raise exception 'own_code'; end if;
  if exists (select 1 from public.blocks where (a = me and b = other) or (a = other and b = me)) then raise exception 'unknown_code'; end if;
  update public.friendships set status = 'accepted' where a = other and b = me;
  if found then delete from public.friend_declines where (a = me and b = other) or (a = other and b = me); return other_name; end if;
  if exists (select 1 from public.friend_declines where a = me and b = other and at > now() - interval '30 days') then return other_name; end if;
  if (select count(*) from public.friendships where a = me and status = 'pending') >= 30 then raise exception 'too_many'; end if;
  if (select count(*) from public.friendships where me in (a, b)) >= 200 then raise exception 'too_many'; end if;
  insert into public.friendships (a, b) values (me, other) on conflict do nothing;
  return other_name;
end $$;

-- 7. Fil public : un commentaire n'y apparaît que si son auteur est majeur (un ami de 16 ans qui commente
--    la séance publique d'un ami reste visible des amis seulement).
create or replace function public.public_extras(p_events bigint[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ev as (select f.id from public.feed f where f.id = any (p_events[1:40]) and public.sees_public(f.user_id, f.data)),
  hidden as (select ref from public.reports where kind = 'comment' and status = 'open' group by ref having count(distinct reporter) >= 3),
  ch as (select c.* from public.cheers c where c.event_id in (select id from ev) and not public.blocked_with(c.from_user)),
  cm as (select c.* from public.comments c where c.event_id in (select id from ev) and not public.blocked_with(c.user_id)
    and c.id not in (select ref from hidden where ref is not null)
    and exists (select 1 from public.profiles a where a.id = c.user_id and a.adult))
  select jsonb_build_object(
    'cheers', coalesce((select jsonb_agg(jsonb_build_object('event_id', c.event_id, 'from_user', c.from_user, 'to_user', c.to_user, 'kind', c.kind, 'created_at', c.created_at)) from ch c), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'event_id', c.event_id, 'user_id', c.user_id, 'to_user', c.to_user, 'body', c.body, 'created_at', c.created_at) order by c.created_at) from cm c), '[]'::jsonb),
    'names', coalesce((select jsonb_object_agg(p.id, p.name) from public.profiles p where
      p.id in (select user_id from cm) or (p.id in (select from_user from ch) and (public.is_public(p.id) or public.can_see_profile(p.id)))), '{}'::jsonb))
$$;
revoke execute on function public.public_extras(bigint[]) from public, anon, authenticated;
grant execute on function public.public_extras(bigint[]) to authenticated;

-- 8. Espaces de fichiers : une seule photo de profil (« <id>/a.jpg »), et un plafond de fichiers par compte
--    (fil : 400, soit 90 jours de photos et miniatures ; photos de progrès : 1 500).
create or replace function public.my_file_count(p_bucket text) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects where bucket_id = p_bucket and (storage.foldername(name))[1] = (select auth.uid())::text
$$;
revoke execute on function public.my_file_count(text) from public, anon, authenticated;
grant execute on function public.my_file_count(text) to authenticated;
drop policy if exists "avatars : ajouter la mienne" on storage.objects;
create policy "avatars : ajouter la mienne" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/a.jpg');
drop policy if exists "fil : ajouter les miennes" on storage.objects;
create policy "fil : ajouter les miennes" on storage.objects for insert to authenticated
  with check (bucket_id = 'feed' and (storage.foldername(name))[1] = (select auth.uid())::text and public.my_file_count('feed') < 400);
drop policy if exists "photos : ajouter les miennes" on storage.objects;
create policy "photos : ajouter les miennes" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text and public.my_file_count('photos') < 1500);

-- =========================================================
-- v0.10.0 · Fiabilité
-- =========================================================
-- 1. Les dates du serveur suivent l'heure de chacun, pas l'heure UTC.
--    current_date est la date à Londres : en Amérique, un défi « se terminait » dès 19 ou 20 h le dernier jour,
--    et une séance notée tard le soir tombait le lendemain. On compare désormais avec la date la plus en retard
--    du monde (UTC-12) pour dire « terminé », et la plus en avance (UTC+14) pour compter les jours écoulés :
--    personne n'est refusé tant que ce n'est pas fini chez lui.
create or replace function public.day_min() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Etc/GMT+12')::date $$;
create or replace function public.day_max() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Etc/GMT-14')::date $$;
revoke execute on function public.day_min(), public.day_max() from public, anon, authenticated;   -- utilisées seulement à l'intérieur des fonctions du serveur

create or replace function public.put_challenge(p_id text, p_t text, p_g numeric, p_s date, p_e date, p_n text, p_x text, p_team boolean default false, p_guild uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  -- défi qui existe déjà et qui n'est pas le mien : mêmes règles que pour le rejoindre
  if exists (select 1 from public.challenges where id = p_id and owner is distinct from me) then perform public.join_challenge(p_id); return; end if;
  if (select count(*) from public.challenge_members where user_id = me) >= 50 then raise exception 'too_many'; end if;
  p_n := btrim(coalesce(p_n, ''));
  if char_length(p_n) not between 1 and 60 or p_n ~ '[<>[:cntrl:]]' or not public.clean_text(p_n) then raise exception 'bad_name'; end if;
  if coalesce(p_x, '') ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if p_t not in ('s', 'v', 'l', 'c', 'p') or p_s is null or p_e is null or p_e < p_s or p_e - p_s > 400 then raise exception 'bad_data'; end if;
  if p_guild is not null and not exists (select 1 from public.challenges where id = p_id) then
    if not public.in_guild(p_guild) then raise exception 'not_allowed'; end if;
    if exists (select 1 from public.challenges where guild = p_guild and e >= public.day_min()) then raise exception 'club_busy'; end if;
  end if;
  insert into public.challenges (id, owner, t, g, s, e, n, x, team, guild)
    values (p_id, me, p_t, p_g, p_s, p_e, p_n, btrim(coalesce(p_x, '')), coalesce(p_team, false) or p_guild is not null, p_guild)
    on conflict (id) do nothing;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
end $$;

create or replace function public.join_challenge(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); c public.challenges;
begin
  select * into c from public.challenges where id = p_id;
  if c.id is null then raise exception 'unknown_challenge'; end if;
  if c.e < public.day_min() then raise exception 'challenge_over'; end if;
  if c.owner is distinct from me and (case when c.guild is not null then not public.in_guild(c.guild) else not public.is_friend(c.owner) end) then raise exception 'not_allowed'; end if;
  if c.owner is distinct from me and public.blocked_with(c.owner) then raise exception 'not_allowed'; end if;
  if c.t = 'p' and c.owner is distinct from me and c.x is distinct from me::text then raise exception 'not_allowed'; end if;
  if c.t = 'p' and (select count(*) from public.challenge_members where challenge_id = p_id and user_id <> me) >= 2 then raise exception 'full'; end if;
  if (select count(*) from public.challenge_members where challenge_id = p_id) >= 50 then raise exception 'full'; end if;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
end $$;

create or replace function public.invite_preview(p_kind text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code, ''))); r jsonb; gid uuid;
begin
  if c !~ '^[A-HJ-NP-Z2-9]{8}$' then return null; end if;
  if p_kind = 'f' then
    select jsonb_build_object('name', name) into r from public.profiles where code = c;
    return r;
  end if;
  if p_kind = 'c' then
    select id, jsonb_build_object('name', name, 'color', color) into gid, r from public.guilds where code = c;
    if gid is null then return null; end if;
    r := r || jsonb_build_object('members', (select count(*) from public.guild_members where guild_id = gid));
    r := r || coalesce((select jsonb_build_object('ch', jsonb_build_object('n', ch.n, 't', ch.t, 'g', ch.g, 'e', ch.e,
        'v', coalesce((select sum(m.value) from public.challenge_members m where m.challenge_id = ch.id), 0)))
      from public.challenges ch where ch.guild = gid and ch.e >= public.day_min() order by ch.created_at desc limit 1), '{}'::jsonb);
    return r;
  end if;
  return null;
end $$;

create or replace function public.set_score(p_id text, p_value numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); c public.challenges; days int; cap numeric;
begin
  select * into c from public.challenges where id = p_id;
  if c.id is null then return; end if;
  if public.day_min() > c.e + 1 then raise exception 'challenge_over'; end if;   -- un jour de marge pour les séances notées tard
  days := greatest(1, least(public.day_max(), c.e) - c.s + 1);
  cap := case c.t when 's' then days            -- une séance par jour au plus (comme dans l'app)
                  when 'c' then days * 600      -- 10 h de cardio par jour au plus
                  when 'p' then 100             -- duel : un pourcentage
                  when 'l' then 200             -- progression de force en %
                  else 100000 end;
  update public.challenge_members set value = least(greatest(coalesce(p_value, 0), 0), cap), updated_at = now()
    where challenge_id = p_id and user_id = me;
end $$;

-- 2. Journal des erreurs : une même erreur qui se répète n'occupe qu'une ligne (compteur n, dernière fois last_at).
--    Avant, une seule erreur en boucle sur un téléphone remplissait les 300 places de l'heure et cachait les autres.
alter table public.app_errors add column if not exists n int not null default 1;
alter table public.app_errors add column if not exists last_at timestamptz not null default now();
create index if not exists app_errors_msg on public.app_errors (app, msg, at);
create or replace function public.log_error(p_app text, p_screen text, p_msg text, p_stack text, p_device text) returns void
language plpgsql security definer set search_path = '' as $$
declare a text := left(coalesce(p_app, ''), 20); m text := left(coalesce(p_msg, ''), 500); rid bigint;
begin
  select id into rid from public.app_errors where app = a and msg = m and at > now() - interval '1 day' order by at desc limit 1;
  if rid is not null then
    update public.app_errors set n = least(n + 1, 1000000), last_at = now() where id = rid;
    return;
  end if;
  if (select count(*) from public.app_errors where at > now() - interval '1 hour') >= 300 then return; end if;
  delete from public.app_errors where at < now() - interval '90 days';
  insert into public.app_errors (app, screen, msg, stack, device)
  values (a, left(coalesce(p_screen, ''), 40), m, left(coalesce(p_stack, ''), 2000), left(coalesce(p_device, ''), 60));
end $$;

-- =========================================================
-- v0.10.386 · Notifications entre amis (js/push.ts, éteint dans l'app). Sans personne inscrite, ceci ne change rien.
-- La fonction « push » qui les envoie se colle à part, dans Edge Functions.

-- 1 · Téléphones inscrits. Lisible par personne : ni policy, ni droit pour les comptes.
create table if not exists public.push_subs (
  endpoint text primary key check (char_length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|jmt17\.google\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),   -- seulement les services d'envoi connus
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  lang text not null default 'fr' check (lang in ('fr', 'en')),
  tz text not null default 'Europe/Paris' check (char_length(tz) <= 60),
  off text[] not null default '{}',
  seen_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs (user_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

-- 2 · File d'envoi : qui, à qui, quelle sorte. Aucun texte, aucune donnée de santé.
create table if not exists public.push_queue (
  id bigint generated always as identity primary key,
  to_user uuid not null references public.profiles (id) on delete cascade,
  from_user uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('friend', 'accepted', 'meet', 'nudge', 'duel')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_queue_to on public.push_queue (to_user, created_at desc);
alter table public.push_queue enable row level security;
revoke all on public.push_queue from anon, authenticated;

-- 3 · S'inscrire et se désinscrire (depuis l'app)
create or replace function public.push_on(p_endpoint text, p_key text, p_auth text, p_lang text, p_tz text, p_off text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  insert into public.push_subs (endpoint, user_id, p256dh, auth, lang, tz, off)
  values (p_endpoint, me, p_key, p_auth, case when p_lang = 'en' then 'en' else 'fr' end,
    case when exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then p_tz else 'Europe/Paris' end,
    coalesce((select array_agg(k) from unnest(p_off) k where k in ('friend', 'accepted', 'meet', 'nudge', 'duel')), '{}'))
  on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, tz = excluded.tz, off = excluded.off, seen_at = now();
  -- cinq téléphones au plus par compte : les plus anciens partent
  delete from public.push_subs where user_id = me and endpoint not in (select endpoint from public.push_subs where user_id = me order by seen_at desc limit 5);
end $$;
create or replace function public.push_off(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid() $$;
revoke all on function public.push_on(text, text, text, text, text, text[]), public.push_off(text) from public, anon;
grant execute on function public.push_on(text, text, text, text, text, text[]), public.push_off(text) to authenticated;

-- 4 · Faut-il prévenir ? Inscrit, sorte pas coupée, pas bloqué, entre 8 h et 21 h chez la personne, deux par jour au plus.
--     Hors de ces heures, rien n'est envoyé plus tard : la cloche de l'app garde tout.
create or replace function public.push_add(p_to uuid, p_from uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare z text;
begin
  if p_to is null or p_from is null or p_to = p_from then return; end if;
  select tz into z from public.push_subs where user_id = p_to and not (p_kind = any (off)) order by seen_at desc limit 1;
  if z is null then return; end if;
  if extract(hour from now() at time zone z) not between 8 and 20 then return; end if;
  if exists (select 1 from public.blocks where (a = p_to and b = p_from) or (a = p_from and b = p_to)) then return; end if;
  if (select count(*) from public.push_queue where to_user = p_to and created_at > now() - interval '24 hours') >= 2 then return; end if;
  if exists (select 1 from public.push_queue where to_user = p_to and from_user = p_from and kind = p_kind and created_at > now() - interval '20 hours') then return; end if;
  if p_kind = 'friend' and exists (select 1 from public.push_queue where to_user = p_to and kind = 'friend' and created_at > now() - interval '24 hours') then return; end if;   -- des inconnus ne prennent pas les deux places du jour
  insert into public.push_queue (to_user, from_user, kind) values (p_to, p_from, p_kind);
  delete from public.push_queue where created_at < now() - interval '14 days';
end $$;
revoke all on function public.push_add(uuid, uuid, text) from public, anon, authenticated;

-- 5 · Ce qui déclenche. Une notification ratée ne doit JAMAIS empêcher une demande d'ami ou un rendez-vous : toute erreur est avalée.
create or replace function public.push_from_nudge() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'nudge' then perform public.push_add(new.to_user, new.from_user, 'nudge');
  elsif new.kind = 'duo' then perform public.push_add(new.to_user, new.from_user, 'meet'); end if;
  return null;
exception when others then return null; end $$;
drop trigger if exists push_nudge on public.nudges;
create trigger push_nudge after insert on public.nudges for each row execute function public.push_from_nudge();

create or replace function public.push_from_friend() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- a demande, b répond (vérifié dans request_friend et respond_friend, schema.sql du 24 décembre)
  if tg_op = 'INSERT' and new.status = 'pending' then perform public.push_add(new.b, new.a, 'friend');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then perform public.push_add(new.a, new.b, 'accepted'); end if;
  return null;
exception when others then return null; end $$;
drop trigger if exists push_friend on public.friendships;
create trigger push_friend after insert or update of status on public.friendships for each row execute function public.push_from_friend();

create or replace function public.push_from_duel() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.t = 'p' and new.e >= current_date and new.x ~ '^[0-9a-f]{8}-[0-9a-f-]{27}$' and exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.a = new.owner and f.b = new.x::uuid) or (f.b = new.owner and f.a = new.x::uuid))) then perform public.push_add(new.x::uuid, new.owner, 'duel'); end if;
  return null;
exception when others then return null; end $$;
drop trigger if exists push_duel on public.challenges;
create trigger push_duel after insert on public.challenges for each row execute function public.push_from_duel();

-- 6 · La clé qui signe les envois. La fonction « push » la crée toute seule à son premier appel ; ni l'app ni un compte ne peuvent la lire.
create table if not exists public.push_conf (
  one boolean primary key default true check (one),
  pub text not null,
  priv jsonb not null
);
alter table public.push_conf enable row level security;
revoke all on public.push_conf from anon, authenticated;

-- 7 · Ce que la fonction « push » a le droit de demander, et elle seule.
create or replace function public.push_key(p_pub text default null, p_priv jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_pub is not null and p_priv is not null then insert into public.push_conf (pub, priv) values (p_pub, p_priv) on conflict do nothing; end if;
  return (select jsonb_build_object('pub', pub, 'priv', priv) from public.push_conf);
end $$;
-- ttl : combien de temps le service peut garder le message pour un téléphone éteint ; jamais au-delà de 21 h chez la personne.
-- Une ligne ne part qu'une fois, même si l'appel est rejoué. Trop vieille (1 h), elle ne part plus.
create or replace function public.push_take(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q public.push_queue;
begin
  update public.push_queue set sent_at = now() where id = p_id and sent_at is null and created_at > now() - interval '1 hour' returning * into q;
  if q.id is null then return null; end if;
  return jsonb_build_object('kind', q.kind, 'name', (select name from public.profiles where id = q.from_user),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'lang', s.lang, 'ttl', s.ttl))
      from (select p.*, least(14400, extract(epoch from date_trunc('day', now() at time zone p.tz) + interval '21 hours' - (now() at time zone p.tz)))::int as ttl from public.push_subs p
        where p.user_id = q.to_user and not (q.kind = any (p.off)) and extract(hour from now() at time zone p.tz) between 8 and 20) s where s.ttl > 0), '[]'::jsonb));
end $$;
create or replace function public.push_drop(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from public.push_subs where endpoint = p_endpoint $$;
revoke all on function public.push_key(text, jsonb), public.push_take(bigint), public.push_drop(text) from public, anon, authenticated;
grant execute on function public.push_key(text, jsonb), public.push_take(bigint), public.push_drop(text) to service_role;

-- 8 · Dès qu'une ligne entre dans la file, la base réveille la fonction « push ». Elle ne lui donne qu'un numéro.
--     La clé ci-dessous est la clé publique de l'app, déjà visible dans le site.
create extension if not exists pg_net with schema extensions;
create or replace function public.push_wake() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://oqdaseaorgoovhmfyvpz.supabase.co/functions/v1/push', body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json", "apikey": "sb_publishable_iwXBjA2jBN4RSPFJe_J8vg_9Gduyy-k"}'::jsonb, timeout_milliseconds := 10000);
  return null;
exception when others then return null; end $$;
drop trigger if exists push_wake on public.push_queue;
create trigger push_wake after insert on public.push_queue for each row execute function public.push_wake();
revoke all on function public.push_wake(), public.push_from_nudge(), public.push_from_friend(), public.push_from_duel() from public, anon, authenticated;

-- Pour tout retirer (sans toucher au reste) :
-- drop trigger if exists push_nudge on public.nudges; drop trigger if exists push_friend on public.friendships; drop trigger if exists push_duel on public.challenges;
-- drop table if exists public.push_queue, public.push_subs, public.push_conf;
-- drop function if exists public.push_from_nudge(), public.push_from_friend(), public.push_from_duel(), public.push_wake(), public.push_add(uuid, uuid, text), public.push_on(text, text, text, text, text, text[]), public.push_off(text), public.push_key(text, jsonb), public.push_take(bigint), public.push_drop(text);

-- =========================================================
-- v0.10.388 · Bloquer quelqu'un tient aussi côté serveur, entre amis communs et dans un club commun.
-- Seulement des règles de LECTURE plus strictes : rien n'est effacé, tout revient si le blocage est levé. Se relance sans risque.

-- 1. Commentaires : ceux d'une personne bloquée ne se lisent plus, même sous la séance d'un ami commun (dans les deux sens).
drop policy if exists "lire les commentaires" on public.comments;
create policy "lire les commentaires" on public.comments for select to authenticated
  using (user_id = auth.uid() or (not public.blocked_with(user_id) and (to_user = auth.uid() or public.can_read_event_f(event_id))));

-- 2. Bravos : pareil, qu'ils viennent d'elle ou soient pour elle.
drop policy if exists "lire les encouragements" on public.cheers;
create policy "lire les encouragements" on public.cheers for select to authenticated
  using (from_user = auth.uid() or ((to_user = auth.uid() or public.is_friend(to_user) or public.shares_guild(to_user))
    and not public.blocked_with(from_user) and not public.blocked_with(to_user)));

-- 3. Signes, séances proposées (jour et heure), invitations de club : plus lisibles par l'un ni par l'autre.
drop policy if exists "lire mes relances" on public.nudges;
create policy "lire mes relances" on public.nudges for select to authenticated
  using (auth.uid() in (to_user, from_user) and not public.blocked_with(to_user) and not public.blocked_with(from_user));

-- 4. Duel commencé avant le blocage, ou défi chacun pour soi d'un ami commun : le score de l'autre ne se lit plus. Dans un défi d'équipe ou de club, le total compte toujours tout le monde, sans nom.
drop policy if exists "lire les scores de mes défis" on public.challenge_members;
create policy "lire les scores de mes défis" on public.challenge_members for select to authenticated
  using ((public.in_challenge(challenge_id) or public.club_challenge(challenge_id))
    and not (public.blocked_with(user_id) and exists (select 1 from public.challenges c where c.id = challenge_id and (c.t = 'p' or (not c.team and c.guild is null)))));

-- 5. Une invitation de club envoyée avant le blocage ne s'accepte plus.
create or replace function public.club_answer(p_id bigint, p_yes boolean) returns public.guilds
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); n public.nudges; g public.guilds;
begin
  select * into n from public.nudges where id = p_id and to_user = me and kind = 'club';
  if n.id is null or public.blocked_with(n.from_user) then raise exception 'gone'; end if;
  delete from public.nudges where to_user = me and kind = 'club' and data ->> 'g' = n.data ->> 'g';
  if not coalesce(p_yes, false) then return null; end if;
  select * into g from public.guilds where id = (n.data ->> 'g')::uuid;
  if g.id is null or not exists (select 1 from public.guild_members where guild_id = g.id and user_id = n.from_user) then raise exception 'gone'; end if;
  if exists (select 1 from public.guild_members where guild_id = g.id and user_id = me) then return g; end if;
  -- écarté du club : seule une invitation du chef le fait revenir
  if exists (select 1 from public.guild_bans where guild_id = g.id and user_id = me) then
    if n.from_user is distinct from g.owner then raise exception 'gone'; end if;
    delete from public.guild_bans where guild_id = g.id and user_id = me;
  end if;
  if (select count(*) from public.guild_members where user_id = me) >= 5 then raise exception 'too_many'; end if;
  if (select count(*) from public.guild_members where guild_id = g.id) >= 30 then raise exception 'full'; end if;
  insert into public.guild_members (guild_id, user_id) values (g.id, me);
  return g;
end $$;

-- =========================================================
-- v0.10.388 · Rendez-vous d'un club (js/clubmeet.ts) : une séance, un jour, une heure ; chaque membre dit « Je viens » ou non.
-- Pas de lieu, exprès : l'app est ouverte dès 15 ans, ça se dit entre soi. Sans ces tables, l'app ne montre rien. Se relance sans risque.
create table if not exists public.club_meets (
  id bigint generated always as identity primary key,
  guild_id uuid not null references public.guilds (id) on delete cascade,
  by_user uuid not null references public.profiles (id) on delete cascade,
  n text not null check (char_length(n) between 1 and 40 and n !~ '[<>[:cntrl:]]'),
  at timestamptz not null,
  off boolean not null default false,   -- annulé : ceux qui venaient le voient, rien n'est effacé
  created_at timestamptz not null default now()
);
create index if not exists club_meets_guild on public.club_meets (guild_id, at);
create table if not exists public.club_goers (
  meet_id bigint not null references public.club_meets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  yes boolean not null default true,
  primary key (meet_id, user_id)
);
alter table public.club_meets enable row level security;
alter table public.club_goers enable row level security;
revoke all on public.club_meets, public.club_goers from public, anon, authenticated;
grant select on public.club_meets, public.club_goers to authenticated;

-- Lu par les membres du club seulement, jamais entre deux personnes qui se sont bloquées. On écrit par les fonctions.
drop policy if exists "lire les rendez-vous de mes clubs" on public.club_meets;
create policy "lire les rendez-vous de mes clubs" on public.club_meets for select to authenticated
  using (public.in_guild(guild_id) and not public.blocked_with(by_user));
drop policy if exists "lire qui vient" on public.club_goers;
create policy "lire qui vient" on public.club_goers for select to authenticated
  using (not public.blocked_with(user_id) and exists (select 1 from public.club_meets m where m.id = meet_id));

-- Proposer : dans les 15 jours, trois à venir par club, cinq par jour et par personne. Qui propose y va.
create or replace function public.club_meet(p_guild uuid, p_n text, p_at timestamptz) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); txt text := btrim(coalesce(p_n, '')); new_id bigint;
begin
  if not public.in_guild(p_guild) then raise exception 'not_allowed'; end if;
  if char_length(txt) not between 1 and 40 or txt ~ '[<>[:cntrl:]]' or not public.clean_text(txt) then raise exception 'bad_name'; end if;
  if p_at is null or p_at < now() - interval '10 minutes' or p_at > now() + interval '15 days' then raise exception 'bad_data'; end if;
  perform 1 from public.guilds where id = p_guild for update;   -- deux propositions au même instant : l'une après l'autre
  -- trois à la fois, en ne comptant que ceux que cette personne peut voir : pas ceux que plus aucun membre ne suit, ni ceux d'une personne bloquée
  if (select count(*) from public.club_meets m where m.guild_id = p_guild and not m.off and m.at > now() and not public.blocked_with(m.by_user)
    and exists (select 1 from public.club_goers g join public.guild_members b on b.guild_id = m.guild_id and b.user_id = g.user_id where g.meet_id = m.id and g.yes)) >= 3 then raise exception 'full'; end if;
  if (select count(*) from public.club_meets where by_user = me and created_at > now() - interval '1 day') >= 5 then raise exception 'too_many'; end if;
  insert into public.club_meets (guild_id, by_user, n, at) values (p_guild, me, txt, p_at) returning id into new_id;
  insert into public.club_goers (meet_id, user_id) values (new_id, me);
  return new_id;
end $$;

-- Je viens, ou je ne viens pas. Plus personne n'y va : le rendez-vous s'annule tout seul.
create or replace function public.club_meet_go(p_id bigint, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); m public.club_meets;
begin
  select * into m from public.club_meets where id = p_id for update;
  if m.id is null or not public.in_guild(m.guild_id) or public.blocked_with(m.by_user) then raise exception 'not_allowed'; end if;
  if m.off or m.at < now() - interval '2 hours' then raise exception 'gone'; end if;
  insert into public.club_goers (meet_id, user_id, yes) values (p_id, me, coalesce(p_yes, false)) on conflict (meet_id, user_id) do update set yes = excluded.yes;
  if not exists (select 1 from public.club_goers g join public.guild_members b on b.guild_id = m.guild_id and b.user_id = g.user_id where g.meet_id = p_id and g.yes) then
    update public.club_meets set off = true where id = p_id;
  end if;
end $$;

-- Annuler : la personne qui propose, ou le chef du club.
create or replace function public.club_meet_off(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  update public.club_meets m set off = true where m.id = p_id and public.in_guild(m.guild_id)
    and (m.by_user = me or exists (select 1 from public.guilds g where g.id = m.guild_id and g.owner = me));
  if not found then raise exception 'not_allowed'; end if;
end $$;
revoke execute on function public.club_meet(uuid, text, timestamptz), public.club_meet_go(bigint, boolean), public.club_meet_off(bigint) from public, anon, authenticated;
grant execute on function public.club_meet(uuid, text, timestamptz), public.club_meet_go(bigint, boolean), public.club_meet_off(bigint) to authenticated;

-- La purge de chaque nuit (déjà programmée) : ces rendez-vous partent 30 jours après leur date, comme les séances proposées à un ami.
create or replace function public.purge_old() returns void
language sql security definer set search_path = '' as $$
  delete from public.feed where created_at < now() - interval '90 days';
  delete from public.nudges where created_at < now() - interval '30 days';
  delete from public.club_meets where at < now() - interval '30 days';
  delete from public.app_errors where at < now() - interval '90 days';
  delete from public.reports where status <> 'open' and handled_at < now() - interval '1 year';
$$;
revoke execute on function public.purge_old() from public, anon, authenticated;

-- =========================================================
-- v0.10.401 · Défis : deux nouvelles sortes. Clubs : une icône au choix, ou une photo. Rien n'est effacé, se relance sans risque.

-- 1. Défis : w = semaines bouclées (chacun sur son programme), k = kilomètres à pied.
alter table public.challenges drop constraint if exists challenges_t_check;
alter table public.challenges add constraint challenges_t_check check (t in ('s', 'v', 'l', 'c', 'p', 'w', 'k'));
create or replace function public.put_challenge(p_id text, p_t text, p_g numeric, p_s date, p_e date, p_n text, p_x text, p_team boolean default false, p_guild uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me();
begin
  -- défi qui existe déjà et qui n'est pas le mien : mêmes règles que pour le rejoindre
  if exists (select 1 from public.challenges where id = p_id and owner is distinct from me) then perform public.join_challenge(p_id); return; end if;
  if (select count(*) from public.challenge_members where user_id = me) >= 50 then raise exception 'too_many'; end if;
  p_n := btrim(coalesce(p_n, ''));
  if char_length(p_n) not between 1 and 60 or p_n ~ '[<>[:cntrl:]]' or not public.clean_text(p_n) then raise exception 'bad_name'; end if;
  if coalesce(p_x, '') ~ '[<>[:cntrl:]]' then raise exception 'bad_data'; end if;
  if p_t not in ('s', 'v', 'l', 'c', 'p', 'w', 'k') or p_s is null or p_e is null or p_e < p_s or p_e - p_s > 400 then raise exception 'bad_data'; end if;
  if p_guild is not null and not exists (select 1 from public.challenges where id = p_id) then
    if not public.in_guild(p_guild) then raise exception 'not_allowed'; end if;
    if exists (select 1 from public.challenges where guild = p_guild and e >= public.day_min()) then raise exception 'club_busy'; end if;
  end if;
  insert into public.challenges (id, owner, t, g, s, e, n, x, team, guild)
    values (p_id, me, p_t, p_g, p_s, p_e, p_n, btrim(coalesce(p_x, '')), coalesce(p_team, false) or p_guild is not null, p_guild)
    on conflict (id) do nothing;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
end $$;

-- 2. Clubs : l'icône ('' = celle de la couleur), et la photo ('' = pas de photo).
--    Chaque photo a son propre fichier, « <club>/<photo>.jpg », jamais remplacé : ce qui est signalé ne peut pas être échangé en douce.
create sequence if not exists public.club_photo_seq;
revoke all on sequence public.club_photo_seq from public, anon, authenticated;
alter table public.guilds add column if not exists icon text not null default '' check (icon ~ '^[a-z]{0,14}$');
alter table public.guilds add column if not exists photo text not null default '' check (photo ~ '^([a-z0-9]{12})?$');
alter table public.guilds add column if not exists photo_v bigint not null default 0;   -- numéro unique, cité par les signalements
alter table public.guilds add column if not exists photo_by uuid references public.profiles (id) on delete set null;

alter table public.reports add column if not exists file text not null default '';   -- la photo signalée : l'équipe la lit même si elle a été retirée du club

create or replace function public.owns_guild(p_guild text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guilds g where g.id::text = p_guild and g.owner = auth.uid())
$$;
create or replace function public.club_file_count(p_guild text) returns int
language sql stable security definer set search_path = '' as $$
  select case when public.owns_guild(p_guild) then (select count(*)::int from storage.objects where bucket_id = 'clubs' and (storage.foldername(name))[1] = p_guild and owner_id = auth.uid()::text) else 999 end
$$;
-- Affichée ou signalée : le fichier ne s'efface pas et son nom ne se reprend pas, sinon l'équipe jugerait une autre image.
create or replace function public.club_file_locked(p_guild text, p_file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guilds g where g.id::text = p_guild and g.photo <> '' and p_file = g.photo || '.jpg')
    or exists (select 1 from public.reports r where r.guild::text = p_guild and r.status = 'open' and r.file <> '' and p_file = r.file || '.jpg')
$$;
create or replace function public.mod_club_file(p_guild text, p_file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin() and exists (select 1 from public.reports r where r.guild::text = p_guild and r.status = 'open' and r.file <> '' and p_file = r.file || '.jpg')
$$;
-- Lisible par les membres du club, et par personne d'autre (ni avant d'entrer, ni par un lien). Cachée à qui l'a signalée,
-- à tout le club dès trois signalements, et entre deux personnes qui se sont bloquées. L'équipe ne lit que les photos signalées.
create or replace function public.can_read_club_photo(p_guild text, p_file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guilds g where g.id::text = p_guild and g.photo <> '' and p_file = g.photo || '.jpg' and (
    (public.in_guild(g.id) and not coalesce(public.blocked_with(g.photo_by), false)
      and not exists (select 1 from public.reports r where r.kind = 'guild' and r.guild = g.id and r.ref = g.photo_v and r.reporter = auth.uid())
      and (select count(distinct r.reporter) from public.reports r where r.kind = 'guild' and r.guild = g.id and r.ref = g.photo_v and r.status = 'open') < 3)))
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clubs', 'clubs', false, 262144, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "clubs : lire" on storage.objects;
create policy "clubs : lire" on storage.objects for select to authenticated
  using (bucket_id = 'clubs' and ((owner_id = (select auth.uid())::text and public.owns_guild((storage.foldername(name))[1])) or public.mod_club_file((storage.foldername(name))[1], storage.filename(name)) or public.can_read_club_photo((storage.foldername(name))[1], storage.filename(name))));
drop policy if exists "clubs : ajouter, le créateur" on storage.objects;
create policy "clubs : ajouter, le créateur" on storage.objects for insert to authenticated
  with check (bucket_id = 'clubs' and public.owns_guild((storage.foldername(name))[1]) and name ~ '^[0-9a-f-]{36}/[a-z0-9]{12}\.jpg$' and public.club_file_count((storage.foldername(name))[1]) < 10
    and not public.club_file_locked((storage.foldername(name))[1], storage.filename(name)));
drop policy if exists "clubs : supprimer, le créateur" on storage.objects;
create policy "clubs : supprimer, le créateur" on storage.objects for delete to authenticated
  using (bucket_id = 'clubs' and (public.mod_club_file((storage.foldername(name))[1], storage.filename(name))
    or (owner_id = (select auth.uid())::text and public.owns_guild((storage.foldername(name))[1]) and not public.club_file_locked((storage.foldername(name))[1], storage.filename(name)))));

-- L'allure du club, d'un coup : couleur, icône, photo. Le créateur seulement. 
-- Une photo de cette personne attend l'avis de l'équipe : pas de nouvelle d'ici là. Retirée par l'équipe : pas de nouvelle pendant 30 jours. La règle suit la personne, pas le club.
create or replace function public.set_guild_look(p_guild uuid, p_color int, p_icon text, p_photo text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g public.guilds; ph text := coalesce(p_photo, '');
begin
  select * into g from public.guilds where id = p_guild and owner = me for update;
  if g.id is null then raise exception 'not_allowed'; end if;
  if p_color is null or p_color not between 0 and 5 or coalesce(p_icon, '') !~ '^[a-z]{0,14}$' or ph !~ '^([a-z0-9]{12})?$' then raise exception 'bad_data'; end if;
  if ph <> '' and ph <> g.photo then
    if exists (select 1 from public.reports r where r.kind = 'guild' and r.file <> '' and r.target = me and r.status = 'done' and r.handled_at > now() - interval '30 days') then raise exception 'photo_off'; end if;
    if exists (select 1 from public.reports r where r.kind = 'guild' and r.file <> '' and r.target = me and r.status = 'open') then raise exception 'photo_wait'; end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'clubs' and o.name = p_guild::text || '/' || ph || '.jpg') then raise exception 'bad_data'; end if;
    update public.guilds set photo = ph, photo_v = nextval('public.club_photo_seq'), photo_by = me where id = p_guild;
  elsif ph = '' then
    update public.guilds set photo = '', photo_by = null where id = p_guild;
  end if;
  update public.guilds set color = p_color, icon = coalesce(p_icon, '') where id = p_guild;
end $$;

-- Qui a mis la photo quitte le club, ou supprime son compte : sa photo ne reste pas.
create or replace function public.club_photo_leaves() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.guilds set photo = '', photo_by = null where id = old.guild_id and photo_by = old.user_id;
  return null;
end $$;
drop trigger if exists club_photo_leaves on public.guild_members;
create trigger club_photo_leaves after delete on public.guild_members for each row execute function public.club_photo_leaves();

-- 3. Signaler la photo du club (les 10 signalements par jour comptent ensemble).
create or replace function public.report_club_photo(p_guild uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); g public.guilds;
begin
  select * into g from public.guilds where id = p_guild;
  if g.id is null or g.photo = '' or not public.in_guild(p_guild) or g.photo_by is not distinct from me then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.reports where reporter = me and kind = 'guild' and guild = p_guild and ref = g.photo_v) then return; end if;
  if (select count(*) from public.reports where reporter = me and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many'; end if;
  insert into public.reports (reporter, target, guild, reason, kind, ref, file) values (me, g.photo_by, p_guild, 'photo du club', 'guild', g.photo_v, g.photo);
end $$;

-- La modération voit le club et sa photo, et peut la retirer.
create or replace function public.mod_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'ref', r.ref, 'reason', r.reason, 'at', r.created_at,
      'target', r.target, 'name', p.name, 'handle', p.handle, 'pub', p.pub, 'ban', p.pub_ban_until,
      'n', (select count(distinct r2.reporter) from public.reports r2 where r2.status = 'open' and r2.target is not distinct from r.target and r2.kind = r.kind and coalesce(r2.ref, 0) = coalesce(r.ref, 0)),
      'past', (select count(*) from public.reports r3 where r3.target = r.target and r3.status = 'done'),
      'body', case when r.kind = 'comment' then (select body from public.comments where id = r.ref) end,
      'post', case when r.kind = 'post' then (select data ->> 'n' from public.feed where id = r.ref) end,
      'club', case when r.kind = 'guild' then (select jsonb_build_object('id', g.id, 'name', g.name, 'photo', r.file) from public.guilds g where g.id = r.guild) end,
      'bio', case when r.kind = 'profile' then p.bio end, 'av', case when r.kind = 'profile' then p.av end, 'av_v', p.av_v) order by r.created_at)
    from public.reports r left join public.profiles p on p.id = r.target where r.status = 'open'
      and r.id = (select min(r4.id) from public.reports r4 where r4.status = 'open' and r4.target is not distinct from r.target and r4.kind = r.kind and coalesce(r4.ref, 0) = coalesce(r.ref, 0))
    ), '[]'::jsonb);
end $$;
create or replace function public.mod_action(p_report bigint, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  if p_action not in ('dismiss', 'remove', 'suspend') then raise exception 'bad_data'; end if;
  select * into r from public.reports where id = p_report;
  if r.id is null then raise exception 'gone'; end if;
  if p_action in ('remove', 'suspend') then
    if r.kind = 'comment' then delete from public.comments where id = r.ref; end if;
    if r.kind = 'post' then update public.feed set data = data || '{"v":"a"}' where id = r.ref and data ->> 'v' = 'p'; end if;
    if r.kind = 'profile' then update public.profiles set handle = case when p_action = 'remove' then null else handle end, pub = false, bio = '', av = case when av = 'photo' then '' else av end where id = r.target; end if;
    if r.kind = 'guild' then update public.guilds set photo = '', photo_by = null where id = r.guild and photo_v = r.ref; end if;
  end if;
  if p_action = 'suspend' then
    update public.profiles set pub = false, pub_ban_until = now() + interval '30 days' where id = r.target;
    update public.feed set data = data || '{"v":"a"}' where user_id = r.target and data ->> 'v' = 'p';
  end if;
  update public.reports set status = case when p_action = 'dismiss' then 'dismissed' else 'done' end, handled_at = now()
    where status = 'open' and target is not distinct from r.target and kind = r.kind and coalesce(ref, 0) = coalesce(r.ref, 0);
  delete from public.reports where status <> 'open' and handled_at < now() - interval '1 year';   -- gardés un an après traitement
end $$;

-- Un score ne dépasse pas ce qui est possible : une semaine bouclée par semaine du défi, 100 km à pied par jour au plus.
create or replace function public.set_score(p_id text, p_value numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); c public.challenges; days int; cap numeric;
begin
  select * into c from public.challenges where id = p_id;
  if c.id is null then return; end if;
  if public.day_min() > c.e + 1 then raise exception 'challenge_over'; end if;   -- un jour de marge pour les séances notées tard
  days := greatest(1, least(public.day_max(), c.e) - c.s + 1);
  cap := case c.t when 's' then days            -- une séance par jour au plus (comme dans l'app)
                  when 'c' then days * 600      -- 10 h de cardio par jour au plus
                  when 'p' then 100             -- duel : un pourcentage
                  when 'l' then 200             -- progression de force en %
                  when 'w' then ceil(days / 7.0) + 1
                  when 'k' then days * 100
                  else 100000 end;
  update public.challenge_members set value = least(greatest(coalesce(p_value, 0), 0), cap), updated_at = now()
    where challenge_id = p_id and user_id = me;
end $$;

-- 4. L'aperçu d'une invitation montre aussi l'icône. Jamais la photo : elle est réservée aux membres.
create or replace function public.invite_preview(p_kind text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(p_code, ''))); r jsonb; gid uuid;
begin
  if c !~ '^[A-HJ-NP-Z2-9]{8}$' then return null; end if;
  if p_kind = 'f' then
    select jsonb_build_object('name', name) into r from public.profiles where code = c;
    return r;
  end if;
  if p_kind = 'c' then
    select id, jsonb_build_object('name', name, 'color', color, 'icon', icon) into gid, r from public.guilds where code = c;
    if gid is null then return null; end if;
    r := r || jsonb_build_object('members', (select count(*) from public.guild_members where guild_id = gid));
    r := r || coalesce((select jsonb_build_object('ch', jsonb_build_object('n', ch.n, 't', ch.t, 'g', ch.g, 'e', ch.e,
        'v', coalesce((select sum(m.value) from public.challenge_members m where m.challenge_id = ch.id), 0)))
      from public.challenges ch where ch.guild = gid and ch.e >= public.day_min() order by ch.created_at desc limit 1), '{}'::jsonb);
    return r;
  end if;
  return null;
end $$;

revoke execute on function public.owns_guild(text), public.club_file_count(text), public.club_file_locked(text, text), public.mod_club_file(text, text), public.can_read_club_photo(text, text), public.set_guild_look(uuid, int, text, text),
  public.report_club_photo(uuid), public.club_photo_leaves() from public, anon, authenticated;
grant execute on function public.owns_guild(text), public.club_file_count(text), public.club_file_locked(text, text), public.mod_club_file(text, text), public.can_read_club_photo(text, text), public.set_guild_look(uuid, int, text, text),
  public.report_club_photo(uuid) to authenticated;
