-- Seed do grupo de homologação do PlayRound.
-- Idempotente: se o grupo de homologação já existir, não cria de novo.
-- Celulares de teste usam o DDD 00, que não existe no Brasil: nunca são números reais.
do $$
declare
  v_modalidade uuid;
  v_grupo uuid;
  v_local uuid;
  v_agenda uuid;
  v_bruna uuid;
  v_pessoa uuid;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_agora time := (now() at time zone 'America/Sao_Paulo')::time;
  v_primeira date;
  i int;
begin
  select id into v_modalidade from public.modalidade where chave = 'volei_de_areia';
  if v_modalidade is null then
    raise exception 'Modalidade volei_de_areia não encontrada: rode as migrations antes do seed';
  end if;

  if exists (select 1 from public.grupo where nome = 'Vôlei de quarta (homologação)' and homologacao) then
    raise notice 'Grupo de homologação já existe; seed ignorado.';
    return;
  end if;

  insert into public.grupo (nome, modalidade_id, homologacao, regras_personalizadas)
  values (
    'Vôlei de quarta (homologação)', v_modalidade, true,
    jsonb_build_object(
      'jogadores_por_time', 4,
      'melhor_de_sets', 1,
      'valor_avulso_centavos', 1500,
      'confirmacao_ate', 'inicio_do_encontro'
    )
  ) returning id into v_grupo;

  insert into public.local (grupo_id, nome) values (v_grupo, 'Quadra Complesco')
  returning id into v_local;

  insert into public.agenda (grupo_id, local_id, dia_semana, hora_inicio, hora_fim, vigencia_inicio)
  values (v_grupo, v_local, 3, '20:00', '22:00', v_hoje)
  returning id into v_agenda;

  -- Organizadora (também joga). Celular e e-mail abaixo são fictícios: o repositório é público.
  -- Os dados reais da organizadora ficam só no banco. Para recriar o grupo, troque estes valores
  -- localmente antes de rodar o seed e não faça commit da troca.
  insert into public.pessoa (nome, celular, email)
  values ('Bruna Holsbach', '+5500900000999', 'organizadora@exemplo.com.br')
  on conflict (celular) do update set email = excluded.email
  returning id into v_bruna;
  insert into public.membro (grupo_id, pessoa_id, papel, joga) values (v_grupo, v_bruna, 'organizacao', true);

  for i in 1..12 loop
    insert into public.pessoa (nome, celular)
    values ('Jogador ' || i, '+5500900000' || lpad(i::text, 3, '0'))
    on conflict (celular) do update set nome = excluded.nome
    returning id into v_pessoa;
    insert into public.membro (grupo_id, pessoa_id, papel, joga) values (v_grupo, v_pessoa, 'fixo', true);
  end loop;

  for i in 1..3 loop
    insert into public.pessoa (nome, celular)
    values ('Avulso ' || i, '+5500900000' || lpad((100 + i)::text, 3, '0'))
    on conflict (celular) do update set nome = excluded.nome
    returning id into v_pessoa;
    insert into public.membro (grupo_id, pessoa_id, papel, joga) values (v_grupo, v_pessoa, 'avulso', true);
  end loop;

  -- Próximas 8 quartas (a de hoje entra se ainda não terminou)
  v_primeira := v_hoje + ((3 - extract(dow from v_hoje)::int + 7) % 7);
  if v_primeira = v_hoje and v_agora >= '22:00' then
    v_primeira := v_primeira + 7;
  end if;
  for i in 0..7 loop
    insert into public.encontro (grupo_id, agenda_id, data, hora_inicio, hora_fim, local_id, vagas_avulsas)
    values (v_grupo, v_agenda, v_primeira + 7 * i, '20:00', '22:00', v_local, 0)
    on conflict (agenda_id, data) do nothing;
  end loop;
end $$;
