-- O servidor do PlayRound acessa o banco só pela service_role.
-- Este projeto não concede privilégios automáticos em tabelas novas, então
-- concedemos explicitamente à service_role (e só a ela). anon e authenticated
-- continuam sem acesso a nada.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.novo_token() to service_role;
grant execute on function public.limpar_homologacao(uuid, boolean) to service_role;

alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
