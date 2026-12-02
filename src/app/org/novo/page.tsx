import { exigirOrgPagina } from "@/lib/paginaOrg";
import { modalidades } from "@/lib/grupos";
import { CriarGrupo } from "@/components/CriarGrupo";
import { Topo } from "@/components/ui";

export default async function NovoGrupo() {
  await exigirOrgPagina();
  return (
    <main>
      <Topo voltar="/org" />
      <CriarGrupo modalidades={await modalidades()} />
    </main>
  );
}
