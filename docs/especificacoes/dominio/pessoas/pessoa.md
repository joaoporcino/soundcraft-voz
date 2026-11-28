---
nome: "Pessoa"
resumo: "Contrato do modelo desejado para pessoa."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["../../../sistema-atual/dominio/pessoas/pessoa.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado continua proposto; uma representação local de cadastro e opções está implementada em funções puras.
- Integração: Referências de papéis e equipamentos são IDs opacos locais; não consultam os cadastros referenciados nem o modelo futuro de evento.
- Validação: Testes unitários cobrem criação, opções múltiplas, duplicidade, cópia e consulta; persistência, identidade global, escala e ACL não foram validadas.

# Pessoa

Representa uma pessoa e as opções de papéis e equipamentos que ela pode assumir ou usar. Há múltiplas opções de cada tipo: por exemplo, dirigente e integrante, ou piano e violão. Os papéis e equipamentos escolhidos para um evento são tratados por participante e uso no evento; o cadastro de opções não ativa todos automaticamente.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.pessoa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/pessoas/pessoa.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "texto",
      "restricoes": "neste recorte local é um identificador opaco não vazio; preservado e comparado exatamente, sem normalização. Unicidade global e identidade persistente não estão definidas."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome da pessoa; neste recorte o construtor local exige texto não vazio e preserva o valor; limite e obrigatoriedade para outras interfaces permanecem pendentes. Classificação: persistido (proposto); origem: cadastro da pessoa. Nome não comprova identidade autenticada."
    },
    {
      "nome": "papeis",
      "tipo": "colecao de IDs opacos de modelo.papel",
      "restricoes": "neste recorte é uma lista de strings não vazias; múltiplas opções permitidas, repetição exata rejeitada. IDs preservados sem normalização. Opções não ativam papel em evento nem concedem ACL; existência do alvo não é consultada; Classificação: vínculo cadastral persistido proposto; persistência pendente."
    },
    {
      "nome": "equipamentos",
      "tipo": "colecao de IDs opacos de modelo.equipamento",
      "restricoes": "neste recorte é uma lista de strings não vazias; múltiplas opções permitidas, repetição exata rejeitada. IDs preservados sem normalização. Opções não provam posse, conexão física ou uso atual; existência do alvo não é consultada; Classificação: vínculo cadastral persistido proposto; persistência pendente."
    }
  ],
  "referencias_entidades": [
    "modelo.papel",
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "criarPessoa",
      "estado": "implementado",
      "entrada": "id opaco, nome, lista opcional de IDs de papéis e lista opcional de IDs de equipamentos",
      "saida": "nova pessoa em memória",
      "regras": "Exige id e nome como textos não vazios; aceita listas vazias ou múltiplas referências distintas; rejeita repetição exata. Não resolve IDs referenciados nem cria escala ou ACL."
    },
    {
      "nome": "temOpcaoPapel",
      "estado": "implementado",
      "entrada": "ID opaco de papel não vazio",
      "saida": "booleano",
      "regras": "Consulta associação exata na lista papeis desta pessoa; false significa somente que o ID não consta nas opções cadastradas, não papel ativo ou inelegibilidade no evento, nem autorização."
    },
    {
      "nome": "temOpcaoEquipamento",
      "estado": "implementado",
      "entrada": "ID opaco de equipamento não vazio",
      "saida": "booleano",
      "regras": "Consulta associação exata na lista equipamentos desta pessoa; false significa somente que o ID não consta nas opções cadastradas, não uso atual, titularidade, conexão física ou autorização."
    },
    {
      "nome": "adicionarOpcaoPapel",
      "estado": "implementado",
      "entrada": "pessoa e ID opaco de papel não vazio",
      "saida": "nova pessoa com a opção acrescentada",
      "regras": "Preserva todas as opções anteriores e permite várias; rejeita repetição exata; não altera a pessoa recebida nem ativa papel em evento."
    },
    {
      "nome": "adicionarOpcaoEquipamento",
      "estado": "implementado",
      "entrada": "pessoa e ID opaco de equipamento não vazio",
      "saida": "nova pessoa com a opção acrescentada",
      "regras": "Preserva todas as opções anteriores e permite várias; rejeita repetição exata; não altera a pessoa recebida nem cria uso atual no evento."
    }
  ],
  "limitacoes": "Funções locais de cadastro e opções estão implementadas; identidade global, persistência, existência referenciada, integração com escala, autorização e exposição permanecem pendentes. O campo acessos/ACL não é criado por este contrato."
}
```

## Persistência e ciclo de vida dos campos

O nome e as listas de opções de papéis e equipamentos têm persistência proposta, ainda sem implementação. As opções não substituem a escala e o uso atual do evento. Nenhum campo deste contrato concede ACL ou prova quem está falando. Ao excluir a pessoa, remover seus vínculos com outras entidades e deixar as referências afetadas vazias ou removidas conforme sua estrutura, sem excluir as entidades relacionadas; detalhes transacionais e campos obrigatórios afetados exigem contrato.


A associação de pessoas a presets é modelada separadamente em [vínculo de pessoa e preset](vinculo-pessoa-preset.md); a existência desse vínculo não altera a escala nem aplica configuração.

## Limites e regras

As referências não implicam tabelas ou classes já existentes. Para as funções locais implementadas nesta fatia, `id` e IDs referenciados são strings não vazias, opacas, preservadas sem normalização e comparadas exatamente (sensível a maiúsculas/minúsculas); IDs repetidos na mesma lista são rejeitados. As listas podem estar vazias. `criarPessoa` exige `nome` não vazio nesta API local. Isso é uma representação em memória; identidade global, unicidade entre registros, cardinalidade persistida, revisão e persistência continuam pendentes. O [cadastro atual](../../../sistema-atual/dominio/pessoas/pessoa.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio propostos

`temOpcaoPapel` e `temOpcaoEquipamento` consultam somente as opções cadastradas na pessoa. Os predicados e operações de adição não inferem elegibilidade para escala, papel ou equipamento atualmente atribuído, titularidade, presença, conexão física ou autorização. Não consultam se a referência apontada existe. As funções são puras e retornam novas estruturas ao adicionar opções; não persistem dados.
