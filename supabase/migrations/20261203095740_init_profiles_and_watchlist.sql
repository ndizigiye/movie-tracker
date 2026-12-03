-- Per-user settings: region and the streaming services the user subscribes to.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  region text not null default 'NL' check (region ~ '^[A-Z]{2}$'),
  provider_ids integer[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per title on a user's watchlist. tmdb_id + media_type identify the title.
create table public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tmdb_id integer not null,
  media_type text not null check (media_type in ('movie', 'tv')),
  title text not null,
  year integer,
  poster_path text,
  status text not null default 'to_watch' check (status in ('to_watch', 'watched')),
  favourite boolean not null default false,
  added_at timestamptz not null default now(),
  watched_at timestamptz,
  unique (user_id, media_type, tmdb_id)
);

alter table public.profiles enable row level security;
alter table public.watchlist_items enable row level security;

create policy "Users manage their own profile"
  on public.profiles for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users manage their own watchlist"
  on public.watchlist_items for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
