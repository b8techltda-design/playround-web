-- Regra de entrada do grupo, definida pela organização:
--   fechado: entra só pelo link enviado e a organização aprova a entrada
--   aberto:  qualquer pessoa com o link entra direto
alter table public.grupo
  add column if not exists acesso text not null default 'fechado' check (acesso in ('aberto', 'fechado'));

-- Grupos que já existiam funcionavam como abertos: mantém o comportamento.
update public.grupo set acesso = 'aberto' where criado_em < '2026-12-07 18:00:00+00';

-- Situação de quem pediu para entrar. Só "aprovado" + ativo conta como membro.
alter table public.membro
  add column if not exists situacao text not null default 'aprovado' check (situacao in ('aprovado', 'pendente', 'recusado')),
  add column if not exists solicitado_em timestamptz,
  add column if not exists decidido_em timestamptz,
  add column if not exists decidido_por_pessoa_id uuid references public.pessoa(id) on delete set null;

create index if not exists membro_pendente_idx on public.membro (grupo_id) where situacao = 'pendente';
