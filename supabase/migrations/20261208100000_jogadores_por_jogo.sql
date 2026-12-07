-- Quantidade de jogadores por jogo varia por esporte.
-- A modalidade informa quantos times jogam ao mesmo tempo; a sugestão de
-- jogadores por jogo é jogadores_por_time × times_em_quadra. A organização
-- define o número final no grupo (regra "jogadores_por_jogo") ou em um jogo.
update public.modalidade
   set regras_oficiais = regras_oficiais || jsonb_build_object('times_em_quadra', 2)
 where chave = 'volei_de_areia';
