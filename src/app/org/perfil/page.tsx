import { redirect } from "next/navigation";
import { organizadorAtual } from "@/lib/organizacao";
import { FormAcesso } from "@/components/FormAcesso";
import { Titulo, Topo } from "@/components/ui";

export default async function Perfil() {
  const org = await organizadorAtual();
  if (!org) redirect("/entrar");
  if (org.pessoa) redirect("/org");
  return (
    <main>
      <Topo />
      <Titulo sub={`Primeiro acesso com ${org.email}. Só falta seu nome e celular.`}>Seus dados</Titulo>
      <FormAcesso endpoint="/api/org/perfil" destino="/org" botao="Continuar" />
    </main>
  );
}
