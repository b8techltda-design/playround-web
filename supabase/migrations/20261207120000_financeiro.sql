-- Financeiro do grupo.
-- Regra: os fixos (e a organização que joga) dividem o valor mensal das quadras.
-- Avulsos pagam por jogo o valor definido pela organização; o que eles pagam no
-- mês vira crédito e é descontado do valor da quadra no mês seguinte.
-- Se o crédito passar do valor da quadra, a sobra segue para o próximo mês.

-- Valor mensal de cada quadra (editável pela organização). Null = não informado.
alter table public.local
  add column if not exists valor_mensal_centavos int check (valor_mensal_centavos is null or valor_mensal_centavos >= 0);

-- Fechamento do mês: foto dos números no momento em que a organização fechou.
create table if not exists public.fechamento_mes (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupo(id) on delete cascade,
  mes date not null check (extract(day from mes) = 1),
  custo_quadra_centavos int not null default 0 check (custo_quadra_centavos >= 0),
  credito_anterior_centavos int not null default 0 check (credito_anterior_centavos >= 0),
  arrecadado_avulsos_centavos int not null default 0 check (arrecadado_avulsos_centavos >= 0),
  pessoas_na_divisao int not null default 0 check (pessoas_na_divisao >= 0),
  valor_por_pessoa_centavos int not null default 0 check (valor_por_pessoa_centavos >= 0),
  credito_para_proximo_centavos int not null default 0 check (credito_para_proximo_centavos >= 0),
  fechado_em timestamptz not null default now(),
  fechado_por_pessoa_id uuid references public.pessoa(id) on delete set null,
  unique (grupo_id, mes)
);

alter table public.fechamento_mes enable row level security;
alter table public.fechamento_mes force row level security;
revoke all on table public.fechamento_mes from anon, authenticated;
grant select, insert, update, delete on table public.fechamento_mes to service_role;

create index if not exists presenca_pago_em_idx on public.presenca (pago_em) where pagamento = 'pago';
