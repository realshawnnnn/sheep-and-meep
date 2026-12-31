begin;

create table public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  cover_url text,
  created_by uuid not null default auth.uid() references auth.users,
  is_shared boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.book_collaborators (
  book_id uuid primary key references public.books on delete cascade,
  user_id uuid not null references auth.users,
  role text not null default 'collaborator' check (role = 'collaborator'),
  created_at timestamptz not null default now()
);
create table public.mutual_delete_votes (
  book_id uuid not null references public.books on delete cascade,
  user_id uuid not null references auth.users,
  vote boolean not null,
  updated_at timestamptz not null default now(),
  primary key (book_id, user_id)
);
create table public.pages (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books on delete cascade,
  page_index integer not null check (page_index >= 0),
  created_at timestamptz not null default now(),
  unique (book_id, page_index)
);
create table public.items (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages on delete cascade,
  media_type text not null check (media_type in ('photo','video','live_photo')),
  preview_url text,
  original_url text,
  caption text check (char_length(caption) <= 100),
  x_pct numeric not null check (x_pct between 0 and 100),
  y_pct numeric not null check (y_pct between 0 and 100),
  rotation numeric not null default 0,
  z_index integer not null default 0,
  upload_status text not null default 'pending' check (upload_status in ('pending','uploaded','failed')),
  upload_etag text,
  created_by uuid not null default auth.uid() references auth.users,
  created_at timestamptz not null default now()
);
create index items_page_idx on public.items(page_id);

alter table public.books enable row level security;
alter table public.book_collaborators enable row level security;
alter table public.mutual_delete_votes enable row level security;
alter table public.pages enable row level security;
alter table public.items enable row level security;

-- Reset Supabase default grants before allowing specific operations.
revoke all on public.books, public.book_collaborators, public.mutual_delete_votes,
  public.pages, public.items from public, anon, authenticated;
grant select on public.books, public.book_collaborators, public.mutual_delete_votes,
  public.pages, public.items to authenticated;
grant insert (title, cover_url, created_by, is_shared), update (title, cover_url),
  delete on public.books to authenticated;
grant insert (book_id, user_id, role) on public.book_collaborators to authenticated;
grant insert (book_id,page_index), update (page_index), delete on public.pages to authenticated;
grant insert (page_id,media_type,preview_url,original_url,caption,x_pct,y_pct,rotation,z_index,
  upload_status,upload_etag,created_by), update (media_type,preview_url,original_url,caption,
  x_pct,y_pct,rotation,z_index,upload_status,upload_etag), delete on public.items to authenticated;

-- Membership is visible to its holder. Owners know the other fixed user's identity.
create policy membership_read on public.book_collaborators for select to authenticated
  using (user_id = auth.uid());
create policy book_read on public.books for select to authenticated using (
  created_by = auth.uid() or (is_shared and exists (
    select from public.book_collaborators c where c.book_id = books.id and c.user_id = auth.uid()
  ))
);
create policy book_create on public.books for insert to authenticated with check (created_by = auth.uid());
create policy book_edit on public.books for update to authenticated using (created_by = auth.uid());
create policy solo_delete on public.books for delete to authenticated using (created_by = auth.uid() and not is_shared);
create policy member_add on public.book_collaborators for insert to authenticated with check (
  user_id <> auth.uid() and exists (
    select from public.books b where b.id = book_id and b.created_by = auth.uid()
  )
);

-- Adding the second person promotes an existing solo book in the same transaction.
create function public.mark_book_shared() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.books set is_shared = true where id = new.book_id;
  return new;
end;
$$;
revoke all on function public.mark_book_shared() from public, anon, authenticated;
create trigger mark_shared after insert on public.book_collaborators
  for each row execute function public.mark_book_shared();

create policy pages_access on public.pages for all to authenticated using (
  exists (select from public.books b where b.id = book_id)
);
create policy items_read on public.items for select to authenticated using (
  exists (select from public.pages p where p.id = page_id)
);
create policy items_create on public.items for insert to authenticated with check (
  created_by = auth.uid() and exists (select from public.pages p where p.id = page_id)
);
create policy items_edit on public.items for update to authenticated using (
  exists (select from public.pages p where p.id = page_id)
);
create policy items_delete on public.items for delete to authenticated using (
  exists (select from public.pages p where p.id = page_id)
);
create policy votes_read on public.mutual_delete_votes for select to authenticated using (
  exists (select from public.books b where b.id = book_id)
);

create function public.set_delete_vote(p_book_id uuid, p_vote boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  owner_id uuid;
  partner_id uuid;
begin
  select b.created_by into owner_id from public.books b
    where b.id = p_book_id and b.is_shared and (b.created_by = actor or exists (
      select from public.book_collaborators c where c.book_id = b.id and c.user_id = actor
    )) for update;
  select c.user_id into partner_id from public.book_collaborators c where c.book_id = p_book_id;
  if actor is null or owner_id is null or partner_id is null or actor not in (owner_id, partner_id) then
    raise exception 'Shared book with two participants required' using errcode = '42501';
  end if;
  if p_vote is null then
    delete from public.mutual_delete_votes where book_id = p_book_id and user_id = actor;
  elsif not p_vote then
    delete from public.mutual_delete_votes where book_id = p_book_id;
  else
    insert into public.mutual_delete_votes (book_id,user_id,vote) values (p_book_id,actor,true)
      on conflict (book_id,user_id) do update set updated_at = now();
    if (select count(*) from public.mutual_delete_votes
        where book_id = p_book_id and user_id in (owner_id,partner_id) and vote) = 2 then
      delete from public.books where id = p_book_id;
    end if;
  end if;
end;
$$;
revoke all on function public.set_delete_vote(uuid,boolean) from public, anon, authenticated;
grant execute on function public.set_delete_vote(uuid,boolean) to authenticated;
commit;
