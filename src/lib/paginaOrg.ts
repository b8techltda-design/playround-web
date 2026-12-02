import "server-only";
import { redirect } from "next/navigation";
import { organizadorAtual, organizaGrupo } from "./organizacao";

// Guarda das páginas de gestão: exige link mágico e, se informado, papel organizacao no grupo.
export async function exigirOrgPagina(grupoId?: string) {
  const org = await organizadorAtual();
  if (!org) redirect("/entrar");
  if (!org.pessoa) redirect("/org/perfil");
  const permitido = grupoId ? await organizaGrupo(org.pessoa.id, grupoId) : true;
  return { org: { ...org, pessoa: org.pessoa }, permitido };
}
