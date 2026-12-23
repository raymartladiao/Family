-- Run once, after schema.sql.
alter table public.photos add location text, add generation int, add circa boolean not null default false;
