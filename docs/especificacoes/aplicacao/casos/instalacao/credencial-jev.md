---
nome: "Credencial do Jev"
resumo: "Consultar a origem e guardar a chave no cofre do usuário."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../../../interfaces/instalador.md"]
---
## Situação atual

- Entregas: INSTALADOR, INTERFACE-TUI

# Credencial do Jev

Código: [credencial-jev.js](../../../../../src/aplicacao/casos-de-uso/instalacao/credencial-jev.js). A consulta integra as operações de configurações e serviço de voz. A escrita é exclusiva da TUI.

## Objetivo

O administrador local consulta a situação e guarda a chave do Jev. Nível: básico.

## Entrada

A composição injeta a porta síncrona de segredos. O nome fixo é `jev`. A porta oferece `presente(nome)` e `remover(nome)` booleanos, `ler(nome)` com texto ou null na ausência e `gravar(nome, valor)` com retorno vazio. Falhas lançam erro. A consulta usa apenas a presença do nome TYPESAFE_API_KEY. A gravação recebe texto oculto ou um pedido explícito de migração sem valor.

## Fluxo

1. Consultar a presença no cofre. Só na ausência usar a presença da variável. Sem porta injetada, a composição de testes considera apenas o ambiente e recusa a gravação.
2. Na migração, conferir novamente a ausência no cofre antes de ler a variável dentro da composição. Recusar se a origem mudou. Aparar espaços e quebras de linha nas pontas antes de validar. Recusar texto vazio ou com caracteres de controle internos. Gravar o texto aparado e confirmar a presença. A remoção fica restrita à porta.
3. No Windows o adapter usa Entry de @napi-rs/keyring 2.1.3, serviço soundcraft e usuário igual ao nome do provedor. getPassword retorna null para ausência. setPassword substitui a entrada e deleteCredential indica se removeu. A biblioteca é carregada sob demanda. Fora do Windows o cofre fica indisponível. Testes e CI exigem injeção explícita.

## Autorização

O catálogo exige administrador local na consulta. A composição confere a identidade local enviada pela fronteira da TUI antes da escrita, com alvo fixo.

## Resultado e falhas

A consulta informa credencialJev presente ou ausente e origemCredencialJev cofre, ambiente ou null. Em falha, informa indisponivel com origem null e mantém a credencial entre as faltas. Acesso negado ou erro do cofre impede o uso do ambiente. A gravação retorna salvo, chave_invalida, origem_alterada, acesso_negado ou cofre_indisponivel. `cofre_indisponivel` indica falha antes da gravação ou rejeição de `gravar`. Se `gravar` concluir e `presente` retornar falso ou lançar erro, o resultado é `confirmacao_incerta`. A tela consulta a situação antes de nova tentativa. Mensagens do driver ficam restritas ao adapter.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- SEGREDO-NO-COFRE. O cofre prevalece, a variável só vale na ausência, e a ficha e o assistente copiam a variável com Enter ou gravam a chave oculta na entrada do Jev. A colagem com quebra de linha nas pontas grava apenas a chave. A quebra interna impede a escrita. Recusa, cancelamento e falha preservam o cadastro. A confirmação incerta exige uma única chamada a `gravar`, saída do campo e exibição da situação relida. A composição de teste não abre o cofre real.
