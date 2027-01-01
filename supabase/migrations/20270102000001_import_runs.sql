-- AI import runs and their private files (docs/specs/features/27-import-runs.md).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (
  'documents', 'documents', false, 32 * 1024 * 1024,
  array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
);

-- The only thing a browser may do with files: upload the one a run of its own is waiting for.
-- Without select, update and delete policies nobody can read, replace or remove files except the server.
create policy documents_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (select public.is_host()) and exists (
    select 1 from public.documents d
    where d.storage_path = objects.name and d.owner_id = (select auth.uid()) and d.status = 'uploaded'
  ));

create index documents_storage_path_idx on public.documents (storage_path) where storage_path is not null;

-- Creates the set an import will fill, and the run itself. Service role only: the API checks the topic and the admin flag.
create function public.create_import(
  p_owner_id uuid, p_topic_id uuid, p_name text, p_general boolean, p_filename text, p_type text, p_mime_type text, p_settings jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
  v_set_id uuid;
begin
  -- Every open run can hold a file, and storage is small.
  if (select count(*) from public.documents where owner_id = p_owner_id and status in ('uploaded', 'generating')) >= 5 then
    raise exception 'too_many_runs';
  end if;
  insert into public.question_sets (topic_id, owner_id, name, is_general, origin)
  values (p_topic_id, p_owner_id, p_name, p_general, 'ai') returning id into v_set_id;
  -- Storage refuses many characters in names, so the file is called after its type. The real name is in filename.
  insert into public.documents (id, owner_id, set_id, storage_path, filename, mime_type, settings)
  values (v_id, p_owner_id, v_set_id, p_owner_id || '/' || v_id || '/document.' || p_type, p_filename, p_mime_type, p_settings);
  return v_id;
end $$;
revoke execute on function public.create_import(uuid, uuid, text, boolean, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_import(uuid, uuid, text, boolean, text, text, text, jsonb) to service_role;
