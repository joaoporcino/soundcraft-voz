---
nome: "Escolha local de equipamento e retorno"
resumo: "Cadastro de músicos e seleção de equipamento e via de retorno no repositório da instalação."
status: "em_construcao"
ultima_alteracao: "2026-12-07"
links_referencia: ["cadastro-instalacao.md", "../dominio/pessoas/pessoa.md", "../interfaces/cli/especificacao.md"]
---

## Situação atual

- Entregas: ESCOLHA-RETORNO-LOCAL

# Escolha local de equipamento e retorno

## Objetivo

Permitir que o operador local registre músicos e guarde a escolha de equipamento e via de retorno de cada um no cadastro da instalação. A escolha identifica a pessoa cadastrada. Autenticação individual e autorização de controle são operações de outra fatia.

## Contrato da escolha

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.escolha_retorno_local",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/escolha-retorno-local.md",
  "campos": [
    {"nome": "musico", "tipo": "referência", "restricoes": "Obrigatório. ID de pessoa cadastrada em musicos. Uma escolha atual por ID nesta instalação."},
    {"nome": "equipamento", "tipo": "referência", "restricoes": "Obrigatório. ID de equipamento presente nas fontes cadastradas no mixer."},
    {"nome": "medusa", "tipo": "referência", "restricoes": "Obrigatório. ID do equipamento usado na dupla medusa e via de um retorno de ouvido cadastrado."},
    {"nome": "via", "tipo": "inteiro", "restricoes": "Obrigatório e positivo. Com medusa identifica um retorno de ouvido cadastrado. A mesma dupla só pode ser atribuída a um músico. Quando conhecida, a saída lógica do retorno também é exclusiva."}
  ],
  "referencias_entidades": ["modelo.cadastro_instalacao", "modelo.pessoa"]
}
```

O documento da instalação pode incluir as coleções `musicos` e `escolhasRetorno`. A ausência de ambas representa coleções vazias. `musicos` guarda pessoas no formato produzido por `criarPessoa`, com IDs únicos. `escolhasRetorno` guarda referências a essas pessoas e às opções do cadastro. O estado observado da mesa é independente das escolhas locais.

## Operações

- `ensaio registrar-musico --id ID --nome NOME` cria uma pessoa no cadastro local. Um ID existente retorna `musico_ja_cadastrado`.
- `retorno escolher --musico ID --equipamento ID --medusa ID --via N` grava ou substitui a escolha da pessoa em uma só operação. Ausência da pessoa, fonte ou retorno, e retorno atribuído a outro músico produzem `musico_nao_cadastrado`, `equipamento_indisponivel`, `retorno_indisponivel` e `retorno_em_uso`.
- `retorno consultar --musico ID` lê a escolha e resolve a situação atual de mapeamento da via. Pessoa sem escolha produz `escolha_ausente`.

O comando usa o repositório de instalação selecionado na composição. `--repositorio` permite configurar um arquivo alternativo. A situação da escolha é `mapeado` ou `mapeamento_pendente`, conforme a consulta à instalação. Uma escolha pendente pode ser guardada como preferência local. As operações somente persistem e consultam cadastro.

Atualização lê o documento e valida as referências sob exclusão entre escritores da aplicação. Publica o documento completo no mesmo sistema de arquivos, depois de validar a alteração. Um escritor concorrente pode receber `repositorio_ocupado` e pode tentar novamente. Em caso de encerramento abrupto com arquivo `<repositorio>.lock` residual, a liberação desse arquivo exige verificar que já não há um escritor ativo.

## Critérios de aceite

- Cadastrar dois músicos, registrar escolhas diferentes e consultar ambas em invocações separadas da CLI.
- Recusar o mesmo retorno para outro músico, fonte inexistente e escolha de músico ausente. Preservar a escolha anterior após recusa.
- Recuperar a escolha de um retorno pendente sem inventar o AUX. As operações rodam com a mesa desconectada.
