-- Busca pública de vagas por CEP.
-- Cada quadra pode ter CEP; bairro, cidade e UF vêm do ViaCEP. A busca usa o
-- código IBGE da cidade (mais confiável que o nome) e ordena pelo bairro.
-- O CEP de quem busca não é guardado.
alter table public.local
  add column if not exists cep text check (cep is null or cep ~ '^\d{8}$'),
  add column if not exists bairro text,
  add column if not exists cidade text,
  add column if not exists uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  add column if not exists ibge text check (ibge is null or ibge ~ '^\d{7}$');

create index if not exists local_ibge_idx on public.local (ibge) where ibge is not null;
create index if not exists grupo_aberto_idx on public.grupo (id) where acesso = 'aberto';
