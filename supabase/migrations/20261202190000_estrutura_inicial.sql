-- PlayRound: estrutura inicial
-- Banco exclusivo do PlayRound (projeto playround-prod).
-- Todo dado nasce dentro de um grupo; grupos com homologacao = true são de teste.
-- Leituras e escritas passam pelo servidor (service_role). RLS ativa em tudo,
-- sem políticas para anon/authenticated: a chave pública não lê nada.

-- Gera um token longo e não adivinhável (64 caracteres hex, ~244 bits aleatórios).
create or replace function public.novo_token() returns text
language sql volatile
set search_path = ''
as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;

-- =========================================================================
-- Regras da modalidade
-- =========================================================================
create table public.modalidade (
  id uuid primary key default gen_random_uuid(),
  chave text not null unique,
  nome text not null,
  regras_oficiais jsonb not null default '{}'::jsonb,
  fonte_da_regra text,
  criado_em timestamptz not null default now()
);

create table public.categoria_votacao (
  id uuid primary key default gen_random_uuid(),
  modalidade_id uuid not null references public.modalidade(id) on delete cascade,
  chave text not null,
  nome text not null,
  ordem int not null default 0,
  unique (modalidade_id, chave)
);

-- =========================================================================
-- Recursos compartilhados
-- =========================================================================
create table public.pessoa (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  celular text unique check (celular ~ '^\+[1-9][0-9]{7,14}$'),
  email text unique check (email is null or email = lower(email)),
  criado_em timestamptz not null default now()
);

create table public.grupo (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  modalidade_id uuid not null references public.modalidade(id),
  regras_personalizadas jsonb not null default '{}'::jsonb,
  homologacao boolean not null default false,
  token_convite text not null unique default public.novo_token(),
  criado_em timestamptz not null default now()
);

create table public.membro (
  grupo_id uuid not null references public.grupo(id) on delete cascade,
  pessoa_id uuid not null references public.pessoa(id) on delete cascade,
  papel text not null check (papel in ('organizacao', 'fixo', 'avulso')),
  joga boolean not null default true,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  primary key (grupo_id, pessoa_id)
);
create index membro_pessoa_idx on public.membro (pessoa_id);

create table public.local (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupo(id) on delete cascade,
  nome text not null,
  endereco text
);
create index local_grupo_idx on public.local (grupo_id);

create table public.agenda (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupo(id) on delete cascade,
  local_id uuid references public.local(id) on delete set null,
  dia_semana smallint not null check (dia_semana between 0 and 6), -- 0 = domingo
  hora_inicio time not null,
  hora_fim time not null,
  vigencia_inicio date not null default (now() at time zone 'America/Sao_Paulo')::date,
  vigencia_fim date,
  check (hora_fim > hora_inicio)
);
create index agenda_grupo_idx on public.agenda (grupo_id);

create table public.encontro (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupo(id) on delete cascade,
  agenda_id uuid references public.agenda(id) on delete set null,
  data date not null,
  hora_inicio time not null,
  hora_fim time not null,
  local_id uuid references public.local(id) on delete set null,
  status text not null default 'agendado'
    check (status in ('agendado', 'aberto', 'em_quadra', 'encerrado', 'cancelado')),
  vagas_avulsas int not null default 0 check (vagas_avulsas >= 0),
  token_link text not null unique default public.novo_token(),
  motivo_cancelamento text,
  regras_do_encontro jsonb,
  criado_em timestamptz not null default now(),
  unique (agenda_id, data),
  check (hora_fim > hora_inicio),
  check (status <> 'cancelado' or motivo_cancelamento is not null)
);
create index encontro_grupo_data_idx on public.encontro (grupo_id, data);

create table public.presenca (
  encontro_id uuid not null references public.encontro(id) on delete cascade,
  pessoa_id uuid not null references public.pessoa(id) on delete cascade,
  tipo text not null check (tipo in ('fixo', 'avulso')),
  resposta text not null default 'sem_resposta' check (resposta in ('vou', 'nao_vou', 'sem_resposta')),
  respondido_em timestamptz,
  chegou boolean not null default false,
  pagamento text not null default 'isento' check (pagamento in ('isento', 'pendente', 'pago')),
  valor_centavos int not null default 0 check (valor_centavos >= 0),
  pago_em timestamptz,
  primary key (encontro_id, pessoa_id)
);
create index presenca_pessoa_idx on public.presenca (pessoa_id);

create table public.consentimento (
  id uuid primary key default gen_random_uuid(),
  pessoa_id uuid not null references public.pessoa(id) on delete cascade,
  texto_aceito text not null,
  aceito_em timestamptz not null default now(),
  ip text
);
create index consentimento_pessoa_idx on public.consentimento (pessoa_id);

-- =========================================================================
-- Operação do encontro (telas nos próximos comandos)
-- =========================================================================
create table public.formacao (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references public.encontro(id) on delete cascade,
  criterio text,
  criado_em timestamptz not null default now()
);
create index formacao_encontro_idx on public.formacao (encontro_id);

create table public.time (
  id uuid primary key default gen_random_uuid(),
  formacao_id uuid not null references public.formacao(id) on delete cascade,
  letra text not null check (letra in ('A', 'B', 'C', 'D')),
  unique (formacao_id, letra)
);

create table public.time_jogador (
  time_id uuid not null references public.time(id) on delete cascade,
  pessoa_id uuid not null references public.pessoa(id) on delete cascade,
  primary key (time_id, pessoa_id)
);

create table public.partida (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references public.encontro(id) on delete cascade,
  ordem int not null,
  time_a_id uuid references public.time(id) on delete set null,
  time_b_id uuid references public.time(id) on delete set null,
  operador_pessoa_id uuid references public.pessoa(id) on delete set null,
  status text not null default 'aguardando' check (status in ('aguardando', 'em_andamento', 'encerrada', 'cancelada')),
  vencedor_time_id uuid references public.time(id) on delete set null,
  iniciada_em timestamptz,
  encerrada_em timestamptz,
  unique (encontro_id, ordem)
);

create table public.lancamento (
  id uuid primary key default gen_random_uuid(),
  partida_id uuid not null references public.partida(id) on delete cascade,
  set_numero int not null default 1,
  time_id uuid references public.time(id) on delete set null,
  pessoa_id uuid references public.pessoa(id) on delete set null,
  tipo text not null default 'ponto',
  desfeito boolean not null default false,
  criado_em timestamptz not null default now()
);
create index lancamento_partida_idx on public.lancamento (partida_id);

create table public.participacao (
  partida_id uuid not null references public.partida(id) on delete cascade,
  pessoa_id uuid not null references public.pessoa(id) on delete cascade,
  time_id uuid references public.time(id) on delete set null,
  primary key (partida_id, pessoa_id)
);

create table public.votacao (
  id uuid primary key default gen_random_uuid(),
  encontro_id uuid not null references public.encontro(id) on delete cascade,
  status text not null default 'fechada' check (status in ('fechada', 'aberta', 'apurada')),
  abre_em timestamptz,
  fecha_em timestamptz,
  unique (encontro_id)
);

create table public.voto (
  votacao_id uuid not null references public.votacao(id) on delete cascade,
  categoria_votacao_id uuid not null references public.categoria_votacao(id) on delete cascade,
  eleitor_pessoa_id uuid not null references public.pessoa(id) on delete cascade,
  votado_pessoa_id uuid not null references public.pessoa(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (votacao_id, categoria_votacao_id, eleitor_pessoa_id)
);

-- =========================================================================
-- Segurança: RLS em todas as tabelas, nenhum acesso para anon/authenticated
-- =========================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'modalidade','categoria_votacao','pessoa','grupo','membro','local','agenda',
    'encontro','presenca','consentimento','formacao','time','time_jogador',
    'partida','lancamento','participacao','votacao','voto'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

revoke all on function public.novo_token() from public, anon, authenticated;
grant execute on function public.novo_token() to service_role;
