-- GEYFSP online applications — database setup
-- Run once in the Supabase SQL editor (or `supabase db push`).
--
-- Security model
--  * Row Level Security is ON for every table and NO policies are granted to the public `anon`
--    or `authenticated` roles. Browsers can never read or write these tables directly.
--  * The website server uses the service-role key (server-side only) to insert applications.
--  * Applicant documents live in a PRIVATE storage bucket; admins will view them through
--    short-lived signed URLs from the admin dashboard (next phase).

create extension if not exists pgcrypto;

-- Uploaded documents (created when the applicant picks a file, linked on submission)
create table if not exists public.geyfsp_uploads (
  id              uuid primary key,
  document        text not null,
  storage_path    text not null unique,
  content_type    text not null check (content_type in ('application/pdf','image/jpeg','image/png')),
  size_bytes      integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  original_name   text,
  application_id  uuid,
  created_at      timestamptz not null default now()
);

-- Applications
create table if not exists public.geyfsp_applications (
  id                     uuid primary key default gen_random_uuid(),
  reference              text not null unique,
  programme_year         integer not null default 2027,
  applicant_type         text not null check (applicant_type in ('business','individual')),
  full_name              text not null,
  email                  text not null,
  phone                  text not null,
  id_number              text not null,
  date_of_birth          date not null,
  age_at_close           integer not null,
  declined_declarations  text[] not null default '{}',
  answers                jsonb not null,
  status                 text not null default 'submitted'
                         check (status in ('submitted','under_review','shortlisted','approved','unsuccessful','withdrawn')),
  admin_notes            text,
  submitted_at           timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- One application per ID number per programme year
create unique index if not exists geyfsp_one_per_id_per_year
  on public.geyfsp_applications (programme_year, id_number);

alter table public.geyfsp_uploads
  drop constraint if exists geyfsp_uploads_application_fk,
  add constraint geyfsp_uploads_application_fk
  foreign key (application_id) references public.geyfsp_applications(id) on delete set null;

create index if not exists geyfsp_uploads_application_idx on public.geyfsp_uploads (application_id);
create index if not exists geyfsp_applications_status_idx on public.geyfsp_applications (status);

-- Document verification by staff (the PDF's "Verified by — office use only" column)
create table if not exists public.geyfsp_document_checks (
  upload_id    uuid primary key references public.geyfsp_uploads(id) on delete cascade,
  verified     boolean not null,
  verified_by  text not null,
  verified_at  timestamptz not null default now(),
  note         text
);

-- Audit log of every status change (POPIA / accountability)
create table if not exists public.geyfsp_audit_log (
  id              bigint generated always as identity primary key,
  application_id  uuid not null references public.geyfsp_applications(id) on delete cascade,
  actor           text not null,
  action          text not null,
  detail          jsonb,
  created_at      timestamptz not null default now()
);

-- Lock everything down
alter table public.geyfsp_uploads          enable row level security;
alter table public.geyfsp_applications     enable row level security;
alter table public.geyfsp_document_checks  enable row level security;
alter table public.geyfsp_audit_log        enable row level security;
revoke all on public.geyfsp_uploads, public.geyfsp_applications, public.geyfsp_document_checks, public.geyfsp_audit_log from anon, authenticated;
-- Only the server (service_role key) may read and write. Granted explicitly so this works even when the
-- project's "Grant API access to new tables automatically" option is off.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.geyfsp_uploads, public.geyfsp_applications, public.geyfsp_document_checks, public.geyfsp_audit_log to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Atomic submission: create the application and link its uploads in one transaction.
create or replace function public.geyfsp_submit_application(
  p_reference text, p_applicant_type text, p_full_name text, p_email text, p_phone text,
  p_id_number text, p_date_of_birth date, p_age_at_close integer, p_declined text[],
  p_answers jsonb, p_documents jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_doc record;
  v_linked integer;
begin
  insert into geyfsp_applications (reference, applicant_type, full_name, email, phone, id_number,
                                   date_of_birth, age_at_close, declined_declarations, answers)
  values (p_reference, p_applicant_type, p_full_name, p_email, p_phone, p_id_number,
          p_date_of_birth, p_age_at_close, coalesce(p_declined, '{}'), p_answers)
  returning id into v_id;

  for v_doc in select key, value #>> '{}' as upload_id from jsonb_each(p_documents) loop
    update geyfsp_uploads
       set application_id = v_id
     where id = v_doc.upload_id::uuid
       and document = v_doc.key
       and application_id is null;
    get diagnostics v_linked = row_count;
    if v_linked <> 1 then
      raise exception 'Upload % for % is missing or already used', v_doc.upload_id, v_doc.key;
    end if;
  end loop;

  return v_id;
end;
$$;

revoke all on function public.geyfsp_submit_application(text,text,text,text,text,text,date,integer,text[],jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.geyfsp_submit_application(text,text,text,text,text,text,date,integer,text[],jsonb,jsonb) to service_role;

-- Private storage bucket for documents (5 MB limit, PDF/JPG/PNG only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('geyfsp-documents', 'geyfsp-documents', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
