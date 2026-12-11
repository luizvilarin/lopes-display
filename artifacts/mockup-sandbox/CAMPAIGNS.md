# Lopes Display — campanhas sazonais

Implementação aditiva para a revisão de origem d24cc48955db03b33257fed9d00230f6548e51a6.
Nenhuma alteração ao banco ou deploy foi executada. O código legado de resultados,
integração Cultura Lopes, progressões e Signature continua sendo a fonte de verdade.

## Instalação e validação

1. Em uma branch de desenvolvimento criada a partir da main revisada, aplique o patch
   a partir da raiz do repositório com `git apply --check lopes-display-campanhas.patch`
   e depois `git apply lopes-display-campanhas.patch`.
2. Execute `artifacts/mockup-sandbox/patch_campaigns.sql` no SQL Editor do Supabase
   de homologação. Migração aditiva, sem alteração nas tabelas legadas. Não executar
   os scripts históricos indiscriminadamente. A programação começa desabilitada.
3. Crie ou autorize uma conta de marketing no Supabase Auth. Um administrador confiável
   deve conceder a ela o atributo de aplicação `app_metadata.lopes_campaign_admin = true`
   (não o atributo editável user_metadata). Refazer login para atualizar a sessão.
   Não exponha a chave de serviço no frontend. O PIN legado não autoriza novas gravações.
4. Instale dependências com a versão de Node/pnpm compatível com o projeto e execute
   `pnpm --filter @workspace/mockup-sandbox run typecheck` e
   `pnpm --filter @workspace/mockup-sandbox run build`.
   Teste o modelo com Node 22.18+:
   `node --test artifacts/mockup-sandbox/tests/campaign-model.test.mjs`.
5. Na aba **Campanha Natal**, entre com a conta de marketing. Revise os oito rascunhos,
   carregue os arquivos originais e confirme preço, disponibilidade, regras e vigência
   antes de habilitar cada publicação. A migração não publica a oferta automaticamente.
6. Habilite separadamente a programação comercial e a identidade sazonal.
   Use a aba **Campanhas** das TVs para exibição exclusiva ou **Automático** para
   alternância com a sinalização convencional e o placar.
7. Teste em ambiente de homologação com uma TV de cada unidade, duas vigências
   consecutivas e uma campanha vazia. Confira 1920×1080 e 1280×720, offline/reconexão,
   publicação, pausa, imagem inválida, permissões, performance e retorno institucional.
   Depois, promova para produção via processo de publicação existente.

## Artes originais

Os oito cadastros são criados em modo rascunho (sem arte). Os arquivos foram
identificados na Biblioteca da conversa; a materialização local foi bloqueada por
DNS, portanto não estão embutidos no patch e são necessários no primeiro cadastro.

Os materiais internos e os valores comerciais devem ser cadastrados pela equipe de marketing no painel, fora do histórico público do GitHub.

O contêiner da campanha e o tema vão de 09 a 25/12 inclusive. As quatro artes
internas dizem 09 a 21/12, portanto expiram na virada para 22/12. Para os quatro
produtos, a primeira semana (09 a 15/12) foi proposta, não confirmada; ajuste
antes de ativar. Durações são sugestões editáveis. Datas de fim são exclusivas
e os campos representam horário de Goiânia (UTC-03 em dezembro de 2026).

## Contrato de design

Operação: lista cronológica e editorial de publicações, visão rápida do status,
filtros de unidade/tipo, preview 16:9 no editor. A primeira tela mantém o
painel administrativo legado escuro, com vermelho Lopes usado para ações.
Experiência de TV: tema opcional off-white, vermelho profundo, textos escuros
na navegação e fundo escuro aquecido no placar; as artes oficiais lideram
sem sobreposição ou corte. Signature e capas existentes não são redesenhados.
O visual foi revisado em código, não renderizado. A execução e avaliação
visual do Impeccable foram bloqueadas pela falta do launcher e das dependências.

## Comportamento

- A consulta das TVs ocorre a cada 30 segundos, com relógio local para expiração.
- No automático, frequência configurável a cada N ciclos, ordem de campanhas e
  publicações; modo dedicado exibe todas as peças vigentes.
- O tema tem janela e chave independentes. Sem campanha ativa nada é inserido
  no ciclo e a sinalização mantém seu tema normal.
- Artworks são armazenados no bucket campaign-artwork, não em base64/localStorage.
  O bucket é público para leitura das artes destinadas à TV: não carregue conteúdo
  confidencial; as políticas de escrita do novo módulo exigem o papel de marketing.
- Sem conexão, a TV usa a última programação conhecida e respeita expirações
  localmente; uma pausa remota será refletida após a reconexão.
- Para reverter, desabilite ambas as chaves em todas as campanhas; o patch pode
  ser revertido antes do deploy, sem excluir tabelas ou dados. Não remover tabelas
  existentes.
- O patch não resolve toda a segurança do legado, nem as comunicações antigas:
  esses pontos requerem iniciativa de manutenção separada.

## Testes executados

Seis testes unitários em `tests/campaign-model.test.mjs`: limites temporais,
pausa e rascunho, unidades e ordem, retorno de tema, virada semanal/frequência,
e entrada de datas. Build, integração real Supabase e renderização pendentes.
