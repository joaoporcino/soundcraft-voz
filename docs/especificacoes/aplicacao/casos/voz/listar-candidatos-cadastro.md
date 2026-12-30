---
nome: "Listar candidatos do cadastro por voz"
resumo: "Devolve os cadastros ativos de cada tipo de referência, com o rótulo pelo qual podem ser citados."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../harness-interpretacao.md", "selecionar-candidatos-cadastro.md"]
---
## Situação atual

- Entregas: VOZ-CADASTROS

# Listar candidatos do cadastro por voz

Código: [listar-candidatos-cadastro.js](../../../../../src/aplicacao/casos-de-uso/voz/listar-candidatos-cadastro.js). IDs de catálogo: nenhum. Contrato: [ator e candidatos por voz](../../../harness-interpretacao.md#ator-e-candidatos-por-voz).

## Objetivo

É a porta `listar` da [seleção de candidatos](selecionar-candidatos-cadastro.md). Nível: básico. Somente leitura.

## Entrada

Portas `pessoas`, `equipes`, `equipamentos`, `eventos`, `mesa()`, `eventoAtual()` e `etapas(evento)`. `listar(tipo, campos)` recebe o tipo de referência e um `Set` com os campos `nome` e/ou `id` cuja leitura foi autorizada para o ator. Ausência ou formato diferente de `Set`, assim como um conjunto sem esses campos, retorna lista vazia sem consultar as portas. Aceita os tipos de pessoa e equipamento ativos e inativos, mesa ativa, equipamento consultável ativo, evento, papel, equipe e etapa de evento.

O conjunto inclui também os identificadores qualificados das permissões dos filtros usados para o tipo. Sem todas elas a lista é vazia antes de acessar as portas. O nome público de equipamento pode ser derivado do modelo legado; só é usado com `equipamento.modelo` além da concessão de nome.

## Fluxo

1. Cada rótulo contém somente os valores dos campos `nome` e/ou `id` autorizados e disponíveis. A identidade local ainda acompanha o resultado para resolução interna, mas não autoriza sua divulgação.
2. `modelo.equipamento` exclui a mesa da instalação, como antes. `modelo.equipamento_consultavel` inclui os equipamentos ativos, inclusive a mesa. `modelo.equipamento_mesa` inclui somente mesas ativas; as variantes inativas incluem somente registros inativos. Nenhum rótulo contém cor, conexão, fabricante, modelo ou relações com pessoas.
3. Etapa só lista as do evento atual, inclusive a passagem de som; sem evento atual a lista é vazia. Outro tipo devolve lista vazia.

## Autorização

A seleção confere a operação e determina os campos autorizados antes de chamar esta porta. A lista nunca presume autorização quando os campos não foram informados. A revisão de ACL é revalidada pela composição antes de divulgar resultados.

## Resultado e falhas

Lista de `{ id, rotulo }`. Falha de leitura é propagada.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-CADASTRO-ATOR-ACL`: os rótulos usam somente campos autorizados; não há leitura de cadastros sem campo elegível, a mesa aparece para consulta mas permanece fora dos candidatos de escrita.
