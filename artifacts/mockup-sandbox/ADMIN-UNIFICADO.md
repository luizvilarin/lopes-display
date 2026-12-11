# Lopes Display — acesso administrativo único
Base: 51627a52b306b32d040ca454b7bd515ad19a7f93.

O PIN de administração já existente passa a abrir o painel, Campanha Natal e
Avisos & Telões. Não há cadastro ou login de e-mail/senha adicional. Sessões
administrativas existentes baseadas apenas em localStorage não são reaproveitadas;
na primeira utilização da nova versão, digite o PIN normal uma vez.

## Implantação coordenada
1. Verifique no projeto Vercel responsável pelo Lopes Display a presença de
   SUPABASE_SERVICE_ROLE_KEY (variável privada apenas no servidor) e
   SUPABASE_URL ou VITE_SUPABASE_URL. Não use a chave anônima como alternativa.
   Nunca coloque a chave de serviço em uma variável VITE_.
2. Publique a branch de teste com os arquivos deste pacote. O endpoint /api/admin
   exige HTTPS e usa o cookie HttpOnly de sessão.
3. Em homologação, aplique patch_admin_unificado.sql após as migrações de campanhas
   e avisos, e valide entrar com o PIN, editar publicações e avisos, sair e entrar
   novamente, bem como as quatro TVs. O PIN deve continuar o mesmo. Na eventual
   produção antiga, a migração revoga o acesso direto ao PIN, portanto organize
   a promoção da versão e a execução da migração na mesma janela para evitar
   indisponibilidade administrativa temporária.
4. Após o build aprovado, execute a migração no Supabase de produção e promova
   a versão. Sem a migração ou a variável de serviço, o painel não autentica.
   A programação pública das TVs permanece independente da sessão admin.

## Segurança
- A consulta ao PIN ocorre exclusivamente no servidor; 5 tentativas inválidas
  em 10 minutos bloqueiam temporariamente novas tentativas.
- Sessão aleatória de 12h, armazenada em cookie HttpOnly, Secure e SameSite=Strict;
  tokens persistidos como hash e revogados no logout.
- Supabase continua com leitura pública dos conteúdos ativos e escrita restrita
  ao servidor; a administração de avisos usa a mesma sessão.
- O PIN não é mostrado na tela de alteração.
- Não muda os dados de vendas, pódiо, primeira venda, Signature, metas ou produtos.
  A segurança das tabelas legadas não contempladas exige outra revisão.

## Testes
`node --test artifacts/mockup-sandbox/tests/admin-session.test.mjs` com Node 22+ que suporte registerHooks e strip de TypeScript.
Os seis testes usam um banco simulado; build real e migração em banco não foram executados no ambiente local.
