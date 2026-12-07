import Link from "next/link";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { contarPedidos, gruposDaPessoa } from "@/lib/grupos";
import { Bloco, LinkBotao, Topo } from "@/components/ui";
import { BotaoSair } from "@/components/BotaoSair";
import { PertoDeVoce } from "@/components/PertoDeVoce";

export default async function Org() {
  const { org } = await exigirOrgPagina();
  const grupos = await gruposDaPessoa(org.pessoa.id, "organizacao");
  const pedidos = await contarPedidos(grupos.map((g) => g.grupo.id));
  return (
    <main>
      <Topo><BotaoSair /></Topo>
      <p className="text-texto-2">Olá, {org.pessoa.nome.split(" ")[0]}</p>
      <h1 className="mb-6 mt-1 text-2xl font-bold tracking-tight">Seus grupos</h1>
      {grupos.length === 0 && <Bloco><p className="text-texto-2">Você ainda não organiza nenhum grupo.</p></Bloco>}
      <ul className="space-y-3">
        {grupos.map(({ grupo }) => (
          <li key={grupo.id} className="flex items-stretch rounded-bloco bg-superficie">
            <Link href={`/org/grupos/${grupo.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold">{grupo.nome}</p>
                <p className="text-sm text-texto-2">
                  {grupo.modalidade?.nome} · {grupo.acesso === "fechado" ? "fechado" : "aberto"}{grupo.homologacao ? " · homologação" : ""}
                </p>
                {pedidos.get(grupo.id) ? (
                  <p className="mt-1 text-sm font-semibold text-pendente">{pedidos.get(grupo.id)} {pedidos.get(grupo.id) === 1 ? "pedido" : "pedidos"} de entrada</p>
                ) : null}
              </div>
              <span aria-hidden className="text-lg text-texto-2">›</span>
            </Link>
            <Link href={`/org/grupos/${grupo.id}?aba=ajustes`} className="flex items-center border-l border-linha px-4 text-sm font-medium text-texto-2">
              Opções
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-8 space-y-3">
        <LinkBotao href="/org/novo">Criar grupo</LinkBotao>
        <LinkBotao href="/inicio" variante="secundario">Ver meus próximos jogos</LinkBotao>
      </div>
      <PertoDeVoce />
    </main>
  );
}
