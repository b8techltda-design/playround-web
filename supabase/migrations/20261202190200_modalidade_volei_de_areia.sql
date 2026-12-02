-- Modalidade de referência: Vôlei de areia (regras oficiais + padrões da plataforma).
-- As regras ficam em configuração (JSON), nunca no código.
insert into public.modalidade (chave, nome, regras_oficiais, fonte_da_regra)
values (
  'volei_de_areia',
  'Vôlei de areia',
  jsonb_build_object(
    'jogadores_por_time', 2,
    'pontos_por_set', 21,
    'diferenca_minima', 2,
    'melhor_de_sets', 3,
    'pontos_set_decisivo', 15,
    'troca_de_lado_a_cada', 7,
    'troca_de_lado_set_decisivo', 5,
    'limite_partidas_seguidas', 2,
    'criterio_fila', 'mais_tempo_sem_jogar',
    'tempo_corrido_com_2_times', true,
    'times_menores_se_presenca_diferente', true
  ),
  'FIVB Beach Volleyball Rules'
)
on conflict (chave) do update
  set nome = excluded.nome,
      regras_oficiais = excluded.regras_oficiais,
      fonte_da_regra = excluded.fonte_da_regra;

insert into public.categoria_votacao (modalidade_id, chave, nome, ordem)
select m.id, c.chave, c.nome, c.ordem
  from public.modalidade m,
       (values ('melhor_saque', 'Melhor saque', 1),
               ('defesa', 'Defesa', 2),
               ('levantamento', 'Levantamento', 3)) as c(chave, nome, ordem)
 where m.chave = 'volei_de_areia'
on conflict (modalidade_id, chave) do update
  set nome = excluded.nome, ordem = excluded.ordem;
