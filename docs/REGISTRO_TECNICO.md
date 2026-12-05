# Registro técnico — Pipeline CI/CD

## 1. Objetivo

Este documento registra a configuração do pipeline CI/CD da API Cadastro de Clientes.

## 2. Critérios automatizados

O workflow `.github/workflows/ci.yml` executa:

- análise estática com ESLint;
- testes unitários;
- compilação da aplicação;
- testes de integração;
- inicialização do Node.js 22;
- inicialização do MySQL 8.4;
- importação do arquivo `database/init.sql`;
- criação da imagem Docker;
- publicação no GHCR;
- implantação simulada;
- Health Check.

## 3. Falha encontrada

A falha foi causada por uma variável declarada com o tipo `any` em `src/app.ts`.

O ESLint estava configurado para tratar essa ocorrência como erro:

```text
Unexpected any. Specify a different type
```

A falha ocorreu no job **Análise estática** e impediu a execução dos jobs dependentes.

![Falha no lint](evidencias/01-falha-lint-actions.png)

## 4. Correção realizada

A variável incorreta foi removida de `src/app.ts`. O ESLint permaneceu configurado como critério obrigatório.

![Correção aplicada](evidencias/02-codigo-corrigido.png)

## 5. Aprovação posterior

Após a correção, o pipeline executou novamente a análise estática, os testes, a compilação e os demais jobs.

![Pipeline aprovada](evidencias/13-pipeline-aprovada-corrigida.png)

## 6. Integração por Pull Request

A alteração foi integrada por meio de Pull Request.

![Pull Request criado](evidencias/15-criacao-pull-request.png)

![Merge finalizado](evidencias/16-merge-finalizado.png)

## 7. MySQL e testes de integração

O job de integração iniciou o MySQL 8.4 como serviço do GitHub Actions, aguardou o banco ficar disponível e executou os testes.

![MySQL e integração](evidencias/17-mysql-integration.png)

## 8. Publicação no GHCR

Após a aprovação dos jobs, a imagem foi publicada no GitHub Container Registry com a tag SHA do commit.

![Imagem publicada no GHCR](evidencias/09-ghcr-tag-sha.png)

## 9. Implantação e Health Check

A etapa de implantação simulada confirmou a versão implantada e o Health Check da aplicação.

![Health Check](evidencias/10-health-check.png)

## 10. Bloqueio da versão reprovada

Os jobs utilizam `needs`.

Uma falha no lint impede a execução dos testes unitários, integração, publicação e implantação. Assim, uma versão reprovada não é publicada no GHCR.