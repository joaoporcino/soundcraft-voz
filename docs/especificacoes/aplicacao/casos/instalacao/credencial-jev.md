---
nome: "Credencial do Jev"
resumo: "Consultar a origem e guardar a chave no cofre do usuário."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../interfaces/instalador.md"]
---
## Situação atual

- Entregas: INSTALADOR, INTERFACE-TUI

# Credencial do Jev

Código: [credencial-jev.js](../../../../../src/aplicacao/casos-de-uso/instalacao/credencial-jev.js). A consulta integra as operações de configurações e serviço de voz. A escrita é exclusiva da TUI.

## Objetivo

O administrador local consulta a situação e guarda a chave do Jev. Nível: básico.

## Entrada

A composição injeta a porta síncrona de segredos. O nome fixo é `jev`. A porta oferece `presente(nome)` e `remover(nome)` booleanos, `ler(nome)` com texto ou null na ausência e `gravar(nome, valor)` com retorno vazio. Falhas lançam erro. A composição informa a presença do nome TYPESAFE_API_KEY sem ler seu valor. A gravação recebe texto oculto da TUI.

## Fluxo

1. Consultar a presença no cofre. Só na ausência usar a presença da variável. Sem porta injetada, a composição de testes considera apenas o ambiente e recusa a gravação.
2. Recusar texto vazio, só espaços ou com caracteres de controle. Gravar o texto original no cofre e confirmar a presença. A remoção fica restrita à porta.
3. No Windows o adapter usa Entry de @napi-rs/keyring 2.1.3, serviço soundcraft e usuário igual ao nome do provedor. getPassword retorna null para ausência. setPassword substitui a entrada e deleteCredential indica se removeu. A biblioteca é carregada sob demanda. Fora do Windows o cofre fica indisponível. Testes e CI exigem injeção explícita.

## Autorização

O catálogo exige administrador local na consulta. A composição confere a identidade local enviada pela fronteira da TUI antes da escrita, com alvo fixo.

## Resultado e falhas

A consulta informa credencialJev presente ou ausente e origemCredencialJev cofre, ambiente ou null. Em falha, informa indisponivel com origem null e mantém a credencial entre as faltas. Acesso negado ou erro do cofre impede o uso do ambiente. A gravação retorna salvo, chave_invalida, acesso_negado ou cofre_indisponivel. Falha de confirmação exige consulta antes de nova tentativa. Mensagens do driver ficam restritas ao adapter.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- SEGREDO-NO-COFRE. O cofre prevalece, a variável só vale na ausência, e a TUI grava a chave oculta na entrada do Jev. Recusa, cancelamento e falha preservam o cadastro. A composição de teste não abre o cofre real.
