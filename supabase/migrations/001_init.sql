-- Esquema do sistema de vistoria com IA. Rode no SQL Editor do Supabase, depois rode supabase/seed.sql.

create table if not exists phases (
  slug text primary key,
  name text not null,
  position int not null,
  color text not null default '#64748b'
);

create table if not exists vehicle_parts (
  code text primary key,
  name text not null,
  zone text not null,
  grp text not null
);

create table if not exists damage_types (
  code text primary key,
  name text not null,
  description text not null,
  default_action text not null
);

create table if not exists inspections (
  id uuid primary key default gen_random_uuid(),
  plate text,
  brand text,
  model text,
  color text,
  body_type text,
  phase text not null default 'triagem' references phases(slug),
  status text not null default 'pending' check (status in ('pending','analyzing','done','error')),
  has_damage boolean,
  overall_severity text check (overall_severity in ('nenhuma','leve','moderada','grave')),
  summary text,
  confidence numeric,
  needs_review boolean not null default false,
  safety_risk boolean not null default false,
  route_reason text,
  declared_severity text check (declared_severity in ('nenhuma','leve','moderada','grave')),
  divergence boolean not null default false,
  decision text check (decision in ('aprovada','negada')),
  decision_note text,
  ai_raw jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists inspections_phase_idx on inspections(phase, created_at desc);
create index if not exists inspections_plate_idx on inspections(plate);

create table if not exists inspection_photos (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references inspections(id) on delete cascade,
  storage_path text not null,
  position int not null default 0
);
create index if not exists inspection_photos_insp_idx on inspection_photos(inspection_id, position);

create table if not exists inspection_damages (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references inspections(id) on delete cascade,
  part_code text not null references vehicle_parts(code),
  damage_type text not null references damage_types(code),
  severity text not null check (severity in ('leve','moderada','grave')),
  depth text,
  extent text,
  description text,
  photo_index int not null default 0,
  confidence numeric,
  repair_action text
);
create index if not exists inspection_damages_insp_idx on inspection_damages(inspection_id);

create table if not exists ai_runs (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid references inspections(id) on delete cascade,
  model text,
  prompt_version text,
  input_tokens int,
  output_tokens int,
  latency_ms int,
  status text not null,
  error text,
  created_at timestamptz not null default now()
);

-- Acesso só pelo servidor (service role ignora RLS). Sem policies = anon/authenticated bloqueados.
alter table phases enable row level security;
alter table vehicle_parts enable row level security;
alter table damage_types enable row level security;
alter table inspections enable row level security;
alter table inspection_photos enable row level security;
alter table inspection_damages enable row level security;
alter table ai_runs enable row level security;

-- Bucket privado para as fotos.
insert into storage.buckets (id, name, public) values ('inspections', 'inspections', false)
on conflict (id) do nothing;
