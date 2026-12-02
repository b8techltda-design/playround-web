import Link from "next/link";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { gruposDaPessoa } from "@/lib/grupos";
import { Bloco, LinkBotao, Topo } from "@/components/ui";
import { BotaoSair } from "@/components/BotaoSair";

export default async function Org() {
  const { org } = await exigirOrgPagina();
  const grupos = await gruposDaPessoa(org.pessoa.id, "organizacao");
  return (
    <main>
      <Topo><BotaoSair /></Topo>
      <p className="text-texto-2">Olá, {org.pessoa.nome.split(" ")[0]}</p>
      <h1 className="mb-6 mt-1 text-2xl font-bold tracking-tight">Seus grupos</h1>
      {grupos.length === 0 && <Bloco><p className="text-texto-2">Você ainda não organiza nenhum grupo.</p></Bloco>}
      <ul className="space-y-3">
        {grupos.map(({ grupo }) => (
          <li key={grupo.id}>
            <Link href={`/org/grupos/${grupo.id}`} className="block rounded-bloco bg-superficie p-4">
              <p className="font-semibold">{grupo.nome}</p>
              <p className="text-sm text-texto-2">
                {grupo.modalidade?.nome}{grupo.homologacao ? " · homologação" : ""}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-8 space-y-3">
        <LinkBotao href="/org/novo">Criar grupo</LinkBotao>
        <LinkBotao href="/inicio" variante="secundario">Ver meus próximos jogos</LinkBotao>
      </div>
    </main>
  );
}
