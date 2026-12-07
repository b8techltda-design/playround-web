-- Limpeza da homologação: a organização passa a ser sempre preservada.
-- Mantém o resto da regra: apaga os grupos com homologacao = true (todos ou um),
-- tudo o que pertence a eles e os jogadores que ficarem sem nenhum grupo.
create or replace function public.limpar_homologacao(
  p_grupo uuid default null,
  p_executar boolean default false
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_grupos uuid[];
  v_encontros uuid[];
  v_partidas uuid[];
  v_pessoas uuid[];
  v_resultado jsonb;
begin
  if p_grupo is not null and not exists (
    select 1 from public.grupo g where g.id = p_grupo and g.homologacao = true
  ) then
    raise exception 'Grupo % não existe ou não é de homologação', p_grupo;
  end if;

  select coalesce(array_agg(g.id), '{}') into v_grupos
    from public.grupo g
   where g.homologacao = true and (p_grupo is null or g.id = p_grupo);

  select coalesce(array_agg(e.id), '{}') into v_encontros
    from public.encontro e where e.grupo_id = any (v_grupos);

  select coalesce(array_agg(p.id), '{}') into v_partidas
    from public.partida p where p.encontro_id = any (v_encontros);

  -- Pessoas ligadas aos grupos-alvo que não têm vínculo com nenhum outro grupo.
  select coalesce(array_agg(distinct x.pessoa_id), '{}') into v_pessoas
    from (
      select m.pessoa_id from public.membro m where m.grupo_id = any (v_grupos)
      union
      select pr.pessoa_id from public.presenca pr where pr.encontro_id = any (v_encontros)
    ) x
   -- A organização é sempre preservada: quem organizou algum grupo ou tem
   -- e-mail de acesso (link mágico) não é apagado, mesmo ficando sem grupo.
   where not exists (
     select 1 from public.membro mo
      where mo.pessoa_id = x.pessoa_id and mo.papel = 'organizacao'
   )
   and not exists (
     select 1 from public.pessoa pe where pe.id = x.pessoa_id and pe.email is not null
   )
   and not exists (
     select 1 from public.membro m2
      where m2.pessoa_id = x.pessoa_id and not (m2.grupo_id = any (v_grupos))
   )
   and not exists (
     select 1 from public.presenca p2
       join public.encontro e2 on e2.id = p2.encontro_id
      where p2.pessoa_id = x.pessoa_id and not (e2.grupo_id = any (v_grupos))
   );

  v_resultado := jsonb_build_object(
    'grupos', cardinality(v_grupos),
    'membros', (select count(*) from public.membro where grupo_id = any (v_grupos)),
    'locais', (select count(*) from public.local where grupo_id = any (v_grupos)),
    'agendas', (select count(*) from public.agenda where grupo_id = any (v_grupos)),
    'encontros', cardinality(v_encontros),
    'presencas', (select count(*) from public.presenca where encontro_id = any (v_encontros)),
    'formacoes', (select count(*) from public.formacao where encontro_id = any (v_encontros)),
    'times', (select count(*) from public.time t join public.formacao f on f.id = t.formacao_id where f.encontro_id = any (v_encontros)),
    'partidas', cardinality(v_partidas),
    'lancamentos', (select count(*) from public.lancamento where partida_id = any (v_partidas)),
    'participacoes', (select count(*) from public.participacao where partida_id = any (v_partidas)),
    'votacoes', (select count(*) from public.votacao where encontro_id = any (v_encontros)),
    'votos', (select count(*) from public.voto v join public.votacao vt on vt.id = v.votacao_id where vt.encontro_id = any (v_encontros)),
    'pessoas_sem_grupo', cardinality(v_pessoas),
    'consentimentos', (select count(*) from public.consentimento where pessoa_id = any (v_pessoas))
  );

  if p_executar then
    delete from public.grupo where id = any (v_grupos) and homologacao = true;
    delete from public.pessoa where id = any (v_pessoas);
  end if;

  return v_resultado;
end;
$$;

revoke all on function public.limpar_homologacao(uuid, boolean) from public, anon, authenticated;
grant execute on function public.limpar_homologacao(uuid, boolean) to service_role;
