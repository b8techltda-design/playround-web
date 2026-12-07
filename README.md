# PlayRound (versão web)

Seu jogo da semana, organizado do convite ao ranking.

- Next.js (App Router) + TypeScript + Tailwind, hospedado na Vercel (projeto `playround-web`, funções em São Paulo `gru1`).
- Banco exclusivo Supabase `playround-prod` (`apudcgfbqurfqggsszcs`, São Paulo). Migrations versionadas em `supabase/migrations`.
- Toda regra de negócio fica no servidor (`src/app/api/*` e `src/lib/*`). As telas só exibem e enviam dados.
- Recursos do aparelho só via `src/lib/dispositivo.ts` (preparado para Capacitor).
- Regras do esporte só via `regrasEfetivas(encontro)` em `src/lib/regras.ts` (oficial → grupo → encontro, com a origem de cada valor).

## Variáveis de ambiente

Veja `.env.example`. Nenhuma chave fica no código. `SUPABASE_SERVICE_ROLE_KEY` é usada só no servidor.

## Banco

```bash
supabase link --project-ref apudcgfbqurfqggsszcs
supabase db push                 # aplica supabase/migrations
psql "$DB_URL" -f supabase/seed.sql   # seed do grupo de homologação (idempotente)
```

RLS está ativa em todas as tabelas, sem políticas para `anon`/`authenticated`: a chave pública não lê dados.

## Limpeza da homologação

```bash
npm run limpar-homologacao                  # todos os grupos com homologacao = true
npm run limpar-homologacao -- --grupo=<id>  # só um grupo de homologação
```

Mostra quantos registros serão removidos e exige digitar `APAGAR HOMOLOGACAO`.
Nunca toca em grupos com `homologacao = false`. Jogadores que ficam sem grupo são apagados com seus consentimentos; a organização (quem organizou um grupo ou tem e-mail de acesso) é sempre preservada.
