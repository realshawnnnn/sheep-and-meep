alter table public.items
  add column scale numeric not null default 1
  check (scale between 0.6 and 2);

grant update (scale) on public.items to authenticated;
