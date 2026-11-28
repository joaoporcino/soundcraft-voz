---
nome: "Equipe"
resumo: "Contrato do modelo desejado para equipe."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["../../../sistema-atual/dominio/pessoas/equipe.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado continua proposto; funções locais de cadastro e composição habitual estão implementadas em memória.
- Integração: Integrantes e papéis são representados por IDs opacos locais; não consultam cadastros de pessoa/papel nem a escala do evento.
- Validação: Testes unitários cobrem cadastro, múltiplos papéis, duplicidade, consulta e atualizações sem mutação; persistência, escala e ACL não foram validadas.

# Equipe

Equipe reutilizável em eventos, com integrantes e seus papéis habituais. Trocas temporárias de integrantes e papéis na escala de um evento não alteram o cadastro da equipe. A escolha de embutir os vínculos é uma proposta documental; identidade persistente da relação e persistência ainda precisam ser definidas.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipe",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/pessoas/equipe.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "texto",
      "restricoes": "neste recorte local é um identificador opaco não vazio; preservado e comparado exatamente, sem normalização. Unicidade global e identidade persistente não estão definidas."
    },
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "código cadastral da equipe; neste recorte o construtor local exige texto não vazio e preserva o valor; unicidade e semântica para outras interfaces pendentes. Classificação: persistido (proposto); origem: configuração cadastral da equipe."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome da equipe; neste recorte o construtor local exige texto não vazio e preserva o valor; limites e obrigatoriedade para outras interfaces pendentes. Classificação: persistido (proposto); origem: configuração cadastral da equipe."
    },
    {
      "nome": "integrantes",
      "tipo": "colecao de objetos embutidos",
      "restricoes": "neste recorte é uma lista possivelmente vazia de objetos pessoa/papeis; uma pessoa por vínculo e múltiplos papéis permitidos; duplicatas exatas rejeitadas. IDs preservados sem normalização. Não altera escala de evento nem define ACL; Classificação: persistido (proposto), mas mecanismo de persistência pendente.",
      "campos": [
        {
          "nome": "pessoa",
          "tipo": "ID opaco de modelo.pessoa",
          "restricoes": "neste recorte é uma string não vazia que identifica pessoa no contexto local; duplicada na mesma equipe é rejeitada. Existência do alvo não é consultada; Classificação: vínculo persistido proposto; persistência pendente."
        },
        {
          "nome": "papeis",
          "tipo": "colecao de IDs opacos de modelo.papel",
          "restricoes": "neste recorte é lista possivelmente vazia de strings não vazias; vários papéis são permitidos e duplicatas exatas rejeitadas. Existência dos alvos não é consultada; não define ACL; persistência pendente."
        }
      ]
    }
  ],
  "referencias_entidades": [
    "modelo.pessoa",
    "modelo.papel"
  ],
  "operacoes": [
    {
      "nome": "criarEquipe",
      "estado": "implementado",
      "entrada": "id opaco, codigo, nome e lista opcional de integrantes embutidos",
      "saida": "nova equipe em memória",
      "regras": "Exige id, codigo e nome como textos não vazios; aceita lista de integrantes vazia ou múltipla; pessoa repetida na equipe ou papel repetido no vínculo é rejeitado. Não resolve referências."
    },
    {
      "nome": "papeisHabituaisDe",
      "estado": "implementado",
      "entrada": "equipe e ID opaco de pessoa não vazio",
      "saida": "lista de IDs de papéis ou undefined",
      "regras": "Consulta somente integrantes da equipe. Retorna cópia da lista habitual, inclusive vazia, ou undefined se a pessoa não está cadastrada. Papéis habituais na equipe são independentes das opções da pessoa. Não define nem altera escala de evento ou ACL. IDs duplicados e estrutura inválida geram erro."
    },
    {
      "nome": "adicionarIntegrante",
      "estado": "implementado",
      "entrada": "equipe, ID opaco de pessoa e lista de IDs opacos de papéis",
      "saida": "nova equipe com vínculo habitual acrescentado",
      "regras": "Permite vários papéis; rejeita pessoa repetida na mesma equipe e repetição de papel no vínculo. Não verifica existência dos alvos nem altera evento."
    },
    {
      "nome": "substituirPapeisHabituais",
      "estado": "implementado",
      "entrada": "equipe, ID opaco de pessoa já integrante e lista de IDs opacos de papéis",
      "saida": "nova equipe com lista substituída no vínculo",
      "regras": "Substitui integralmente a lista habitual da pessoa; lista vazia a limpa. Rejeita pessoa não integrante ou papéis duplicados. Não altera escala de evento ou ACL."
    }
  ],
  "limitacoes": "Funções locais de cadastro e composição habitual estão implementadas; identidade global, persistência, existência referenciada, propagação para eventos, autorização e exposição permanecem pendentes."
}
```

## Persistência e ciclo de vida dos campos

Código e nome são dados cadastrais com persistência proposta, ainda sem esquema ou implementação. Para as funções locais implementadas, `id`, `integrantes[].pessoa` e `integrantes[].papeis[]` usam strings opacas não vazias, comparadas exatamente e sem normalização; identificadores repetidos na mesma lista ou equipe são rejeitados. As listas podem ser vazias; inclusão de um integrante sempre exige uma pessoa e pode conter zero ou vários papéis. Papéis habituais da equipe não precisam ser subconjunto das opções cadastradas na pessoa: as referências são independentes e não há consulta cruzada. Isso não resolve referências em repositório e não define identidade global. A composição embutida deve sobreviver a reinício, mas persistência ainda não existe. Referências não autenticam identidades; cadastro de equipe não concede ACL.

## Limites e regras

As referências não implicam tabelas ou classes já existentes. A representação e as regras técnicas documentadas acima valem somente para as funções em memória desta fatia. A identidade persistente, efeitos de alteração posterior da equipe sobre eventos, transações e exposição por interfaces seguem pendentes. O [cadastro atual](../../../sistema-atual/dominio/pessoas/equipe.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio

O integrante da equipe é uma relação embutida no contexto da equipe; não tem ciclo de vida independente nem método próprio.

`papeisHabituaisDe` consulta a lista local de papéis habituais e retorna `undefined` quando a pessoa não consta na equipe. `adicionarIntegrante` e `substituirPapeisHabituais` produzem novas estruturas e não mutam os argumentos. A substituição integral e o tratamento de integrante ausente são decisões desta API em memória; não se aplicam automaticamente a outra interface ou persistência. Nenhum método verifica a existência dos IDs em outro cadastro, elegibilidade para evento ou concessão de ACL.
