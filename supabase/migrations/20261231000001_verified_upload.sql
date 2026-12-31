begin;

alter table public.items
  drop constraint items_upload_status_check,
  add constraint items_upload_status_check
    check (upload_status in ('pending', 'uploaded', 'verified', 'failed')),
  add constraint items_verified_original_check
    check (upload_status <> 'verified' or (
      nullif(btrim(upload_etag), '') is not null and
      nullif(btrim(original_url), '') is not null
    ));

commit;
