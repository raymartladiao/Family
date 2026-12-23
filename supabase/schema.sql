-- Run once in Supabase > SQL Editor.
create table public.admin_users (user_id uuid primary key references auth.users on delete cascade);
alter table public.admin_users enable row level security;
create function public.is_admin() returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.admin_users where user_id = auth.uid()) $$;

do $$ declare t text; begin
  foreach t in array array['albums','photos','videos','family_stories','timeline_events','family_members','time_capsules','family_events'] loop
    execute format('create table public.%I (id uuid primary key default gen_random_uuid(), title text not null, description text, item_date date, path text, published boolean not null default false, created_at timestamptz not null default now())', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    if t <> 'time_capsules' then execute format('create policy public_read on public.%I for select using (published)', t); end if;
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
create policy public_read on public.time_capsules for select using (published and item_date <= (now() at time zone 'Asia/Manila')::date);

alter table public.photos add album_id uuid references public.albums on delete set null, add featured boolean not null default false;
alter table public.videos add album_id uuid references public.albums on delete set null;
alter table public.family_stories add featured boolean not null default false;
alter table public.family_members add generation int not null default 1;
alter table public.family_events add kind text not null default 'birthday' check (kind in ('birthday','anniversary'));

create table public.family_relationships (id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members on delete cascade,
  related_id uuid not null references public.family_members on delete cascade,
  relation text not null check (relation in ('parent','spouse')), created_at timestamptz not null default now(), check (member_id <> related_id));
create table public.memory_submissions (id uuid primary key default gen_random_uuid(),
  sender text not null check (length(sender) <= 80), title text not null check (length(title) <= 120),
  description text not null check (length(description) <= 5000), path text check (path like 'submissions/%'),
  created_at timestamptz not null default now());
alter table public.family_relationships enable row level security;
alter table public.memory_submissions enable row level security;
create policy public_read on public.family_relationships for select using (
  exists(select 1 from public.family_members m where m.id = member_id) and exists(select 1 from public.family_members m where m.id = related_id));
create policy admin_all on public.family_relationships for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy send on public.memory_submissions for insert with check (true);
create policy admin_all on public.memory_submissions for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.family_relationships to anon;
grant insert on public.memory_submissions to anon;
grant select, insert, update, delete on public.family_relationships, public.memory_submissions to authenticated;

-- Private bucket: visitors can open only files used by content they are allowed to see.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media','media',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm']);
create policy media_read on storage.objects for select using (bucket_id = 'media' and (
  exists(select 1 from public.photos p where p.path = objects.name) or
  exists(select 1 from public.videos p where p.path = objects.name) or
  exists(select 1 from public.family_stories p where p.path = objects.name) or
  exists(select 1 from public.timeline_events p where p.path = objects.name) or
  exists(select 1 from public.family_members p where p.path = objects.name) or
  exists(select 1 from public.time_capsules p where p.path = objects.name)));
create policy media_admin on storage.objects for all to authenticated using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());
create policy media_submit on storage.objects for insert with check (bucket_id = 'media' and name like 'submissions/%');
