-- Treinamento da IA dentro da plataforma + validação humana.
-- Rode no SQL Editor do Supabase (depois da 001). É seguro rodar mais de uma vez.

create table if not exists ai_settings (
  id int primary key default 1 check (id = 1),
  instructions text,                       -- null = usar o prompt padrão do sistema
  model text,                              -- null = usar ANTHROPIC_MODEL do ambiente
  review_confidence numeric not null default 0.7,
  auto_budget_max_severity text not null default 'moderada' check (auto_budget_max_severity in ('leve','moderada','grave')),
  use_corrections boolean not null default false,
  corrections_limit int not null default 10,
  updated_at timestamptz not null default now()
);
insert into ai_settings (id) values (1) on conflict (id) do nothing;

create table if not exists ai_prompt_versions (
  id uuid primary key default gen_random_uuid(),
  instructions text not null,
  model text,
  note text,
  created_at timestamptz not null default now()
);

alter table inspections add column if not exists validation_status text check (validation_status in ('confirmada','corrigida'));
alter table inspections add column if not exists validated_at timestamptz;
alter table inspections add column if not exists correction_notes text[] not null default '{}';

alter table inspection_damages add column if not exists source text not null default 'ia' check (source in ('ia','humano'));

alter table ai_settings enable row level security;
alter table ai_prompt_versions enable row level security;
