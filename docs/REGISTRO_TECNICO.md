# Registro técnico — Pipeline CI/CD

Este registro explica como montei o pipeline CI/CD da API Cadastro de Clientes (baseada no repositório `aula_BASE`), quais critérios ele verifica, a falha que provoquei para testar o bloqueio, como corrigi e por que a versão reprovada não chegou ao GHCR.

O pipeline está em `.github/workflows/ci.yml` e roda sozinho a cada `push` em qualquer branch e a cada abertura ou atualização de Pull Request.

## 1. Como o pipeline está organizado

Separei o fluxo em cinco jobs que rodam em sequência. Cada um depende do anterior pelo `needs`, então se um falha, os seguintes nem começam.

**Análise estática.** Instala o Node.js 22 com `actions/setup-node` (com cache do npm), roda `npm ci` e depois `npm run lint`. O ESLint analisa todo o código em `src/` com o parser do TypeScript. A regra `@typescript-eslint/no-explicit-any` está como `error`, então qualquer uso de `any` reprova o job.

**Testes unitários e build.** Roda `npm run test:unit` (Vitest), que testa as validações do domínio de cliente em `tests/unit/cliente.test.ts`. Na sequência roda `npm run build`, que compila o TypeScript com `tsc`. Se algum teste falhar ou houver erro de tipagem, o job reprova.

**Testes de integração.** Sobe um MySQL 8.4 como serviço do GitHub Actions, com usuário, senha e banco `cadastro_clientes` definidos por variáveis de ambiente. O serviço tem health check próprio (`mysqladmin ping`), e o job ainda tem um passo que espera o banco responder antes de seguir. Depois importa o `database/init.sql` para criar a tabela e roda `npm run test:integration`, que sobe a aplicação Fastify e testa as rotas por requisição HTTP.

**Docker e publicação no GHCR.** Faz login no `ghcr.io` com o `GITHUB_TOKEN`, gera a imagem a partir do `Dockerfile` e publica com a tag igual ao SHA do commit (`ghcr.io/heloisa-cardillo/p3-entrega-continua:<sha>`). Esse job só roda em `push`, nunca em Pull Request.

**Implantação simulada e Health Check.** Registra no log qual versão e qual imagem seriam implantadas e tenta acessar a rota `/health` da aplicação.

![Pipeline completo aprovado](evidencias/03-pipeline-aprovada.png)

## 2. Primeira falha: workflow inválido

Logo no começo, uma execução falhou antes de rodar qualquer job: o arquivo `ci.yml` ainda não tinha a seção `jobs`, e o GitHub recusou o workflow com a mensagem `Required property is missing: jobs`. Não foi a falha planejada, mas já mostra que o Actions valida a estrutura do arquivo antes de executar.

![Workflow inválido](evidencias/01-falha-actions.png)

## 3. Falha planejada: análise estática

Para demonstrar o bloqueio, criei o ESLint com a regra `no-explicit-any` como `warn`:

![Configuração inicial do ESLint](evidencias/02-codigo-corrigido.png)

No commit `Demonstrar falha de lint no pipeline` (6ca5128) fiz duas alterações:

- mudei a regra de `warn` para `error` no `eslint.config.mjs`;
- adicionei em `src/app.ts` uma variável tipada como `any`:

```ts
const falhaQualidade: any = "provocar lint";
void falhaQualidade;
```

Antes de subir, rodei o lint no meu terminal e ele já acusou o erro:

![Lint falhando no terminal](evidencias/01-falha-lint-actions.png)

No Actions, a execução #9 reprovou no job **Análise estática** com `Unexpected any. Specify a different type` em `src/app.ts`, linha 4, e o processo terminou com código 1:

![Execução #9 reprovada](evidencias/11-falha-lint-actions.png)

![Log do lint no Actions](evidencias/12-falha-lint-actions.png)

## 4. Como a versão reprovada foi bloqueada

O bloqueio vem de dois mecanismos no `ci.yml`.

O primeiro é o `needs`. Cada job só começa se o anterior terminar com sucesso. Na execução #9, como a análise estática falhou, os testes unitários, a integração, o Docker e a implantação aparecem como pulados (ícone cinza). Nenhuma imagem foi gerada e nada foi publicado no GHCR. Dá para ver isso no print da seção anterior.

O segundo é a condição `if: github.event_name == 'push'` no job de publicação. Em Pull Request o pipeline valida o código, mas não publica imagem. Por isso o PR #2 mostra "2 skipped": publicação e implantação ficaram de fora de propósito. A imagem só é gerada depois que o código foi aprovado e enviado.

## 5. Correção

No commit `Corrigir falha de lint` (212e25d) removi a variável com `any` do `src/app.ts`. A regra continuou como `error`, porque a ideia era manter o critério valendo e corrigir o código, não afrouxar a regra para o pipeline passar.

A execução #10 passou em todos os jobs:

![Execução #10 aprovada](evidencias/13-pipeline-aprovada-corrigida.png)

## 6. Integração por Pull Request

As alterações entraram na `main` por Pull Request, a partir da branch `feature/HeloisaCardillo`.

**PR #1 — Configurar pipeline CI/CD.** Reuniu os seis commits que montaram o pipeline: gatilhos, ESLint, scripts de teste, testes unitários, testes de integração e build/publicação.

![Comparação das branches](evidencias/04-pull-request-abertura.png)

![Descrição do PR #1](evidencias/05-pull-request-descricao.png)

![PR #1 aberto com as checks](evidencias/06-pull-request-abertura.png)

![Confirmação do merge](evidencias/07-pull-request-merge.png)

![PR #1 integrado](evidencias/08-pull-request-finalizado.png)

**PR #2 — Corrigir lint e aprovar pipeline.** Leva os dois commits da demonstração: o que falha (marcado com X vermelho) e o que corrige (marcado com check verde). O histórico do próprio PR mostra a falha e a correção em sequência.

![Abertura do PR #2](evidencias/14-novo-pull-request.png)

![PR #2 com as checks aprovadas](evidencias/15-criacao-pull-request.png)

![PR #2 integrado](evidencias/16-merge-finalizado.png)

**PR #3 — Configurar MySQL no pipeline.** Adicionou o serviço MySQL e a importação do esquema no job de integração (detalhes na seção 7).

**PR #4 — Registro técnico.** Adicionou este documento e as evidências.

## 7. MySQL no job de integração

No PR #3 o job de testes de integração passou a subir o MySQL 8.4 como serviço. No print da execução #14 aparecem os passos: inicialização do container, espera pelo banco, importação do `init.sql` e execução dos testes de integração.

![MySQL no job de integração](evidencias/17-mysql-integration.png)

## 8. Publicação no GHCR

Depois do merge, a imagem foi publicada no GitHub Container Registry. A tag é o SHA completo do commit, então cada imagem fica ligada a uma versão exata do código. No print aparecem duas versões: `43697b0...` (push da branch) e `de32f50...` (merge do PR #1).

![Imagem no GHCR com tag SHA](evidencias/09-ghcr-tag-sha.png)

## 9. Health Check

A aplicação tem a rota `GET /health`, que retorna `{ "status": "ok" }`. Ela é testada no teste de integração (`tests/integration/app.test.ts`), que verifica o status 200 e o corpo da resposta. Esse mesmo teste roda no pipeline, no job de integração.

![Teste do health check](evidencias/10-health-check.png)
