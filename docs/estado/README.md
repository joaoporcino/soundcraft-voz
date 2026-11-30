---
nome: "Estado da implementação: formato"
resumo: "Contrato do arquivo estado.json, fonte única do estado das entregas, marcos e pendências do usuário; o plano e as pendências são gerados a partir dele."
status: "em_construcao"
ultima_alteracao: "2026-11-30"
links_referencia: ["estado.json", "../plano-de-execucao.md", "../suas-pendencias.md", "../../AGENTS.md"]
---
# Estado da implementação: formato

[`estado.json`](estado.json) é a **única fonte** do estado da reconstrução. [`plano-de-execucao.md`](../plano-de-execucao.md), [`entregas.md`](entregas.md) e [`suas-pendencias.md`](../suas-pendencias.md) são gerados por `npm run estado` e não devem ser editados à mão. `npm run estado:check` (também no CI) valida o arquivo contra o repositório e confere se as vistas geradas estão atualizadas.

Especificações descrevem **contrato e comportamento**; não repetem estado nem evidências. Histórico de rodadas fica no Git (mensagens de commit) e em [`docs/historico/`](../historico/).

## Escala de evidência (`nivel`)

Cada entrega registra o nível mais alto **comprovado**. O nível já diz o que não foi validado; não repetir esses avisos em texto.

| Nível | Significa | Exige |
| --- | --- | --- |
| `proposto` | Ideia ou objetivo registrado, sem contrato fechado. | — |
| `contrato` | Especificação suficiente para implementar e testar. | `spec` não vazio |
| `simulado` | Código com testes automatizados usando dependências simuladas. | `codigo` e `testes` não vazios |
| `ci` | Igual a `simulado`, aprovado no CI em Windows e Linux. | evidência `ci` com `ref` de execução do GitHub Actions |
| `fisico` | Exercitado com equipamento ou provedor real, de forma autorizada. | evidência `ci` e evidência `fisico` |
| `liberado` | Disponível para uso real pela aplicação, com ACL e capacidade reais. | `fisico` e `andamento: concluido` |

## Andamento (`andamento`)

`proximo`, `em_andamento`, `bloqueado`, `pausado`, `concluido`, `descartado`.

- No máximo `limite_em_andamento` entregas simultâneas em `em_andamento`.
- `bloqueado` exige `bloqueio` (causa concreta) e, se depender do usuário, `pendencias_usuario`.
- Entregas em `simulado`, `ci` ou `fisico` ainda não concluídas exigem `criterio_promocao`: o que falta, de forma verificável, para subir de nível ou ser descartada. Componente experimental sem critério de promoção não é aceito.

## Estrutura

```json
{
  "formato": "soundcraft.estado.v1",
  "atualizado_em": "AAAA-MM-DD",
  "limite_em_andamento": 3,
  "marcos": [
    {
      "id": "M1",
      "titulo": "texto curto",
      "objetivo": "resultado utilizável que o marco entrega",
      "criterio_saida": ["critério verificável"],
      "andamento": "proximo | em_andamento | concluido",
      "entregas": ["ID-ENTREGA"]
    }
  ],
  "entregas": [
    {
      "id": "MESA-FADER-ENVIO",
      "titulo": "texto curto",
      "area": "mesa | acesso | cadastros | persistencia | harness | voz | interfaces | instalacao | infra",
      "nivel": "proposto | contrato | simulado | ci | fisico | liberado",
      "andamento": "proximo | em_andamento | bloqueado | pausado | concluido | descartado",
      "depende_de": ["OUTRO-ID"],
      "spec": ["docs/especificacoes/..."],
      "codigo": ["src/..."],
      "testes": ["test/..."],
      "evidencias": [
        { "tipo": "ci | teste_local | fisico | documental", "data": "AAAA-MM-DD", "descricao": "texto curto", "ref": "commit, URL ou caminho (opcional, obrigatório para ci)" }
      ],
      "limitacoes": ["limitação específica desta entrega"],
      "bloqueio": "obrigatório se bloqueado",
      "criterio_promocao": "obrigatório em simulado/ci/fisico não concluídos",
      "proximo_passo": "ação concreta seguinte",
      "pendencias_usuario": ["PU-01"]
    }
  ],
  "pendencias": [
    {
      "id": "PU-01",
      "tipo": "decisao | teste_fisico | acesso | informacao",
      "titulo": "texto curto",
      "descricao": "o que o usuário precisa fazer ou decidir",
      "estado": "aberta | resolvida",
      "resolucao": "obrigatório se resolvida: decisão ou resultado, com data"
    }
  ]
}
```

Campos de lista vazios podem ser omitidos. Caminhos são relativos à raiz do repositório. A ordem de `marcos[].entregas` é a ordem de execução; o marco atual é o primeiro não concluído.

## Regras verificadas por `estado:check`

- `formato` igual a `soundcraft.estado.v1`; IDs únicos no padrão `MAIÚSCULAS-COM-HÍFEN` (`M` + número para marcos, `PU-` + número para pendências).
- Valores de enumeração válidos; datas `AAAA-MM-DD` válidas.
- Referências existentes: `depende_de`, `marcos[].entregas`, `pendencias_usuario`; sem ciclos em `depende_de`; cada entrega em no máximo um marco; marco `concluido` só com entregas `concluido` ou `descartado`.
- A relação entre entrega e pendência do usuário vive só em `entregas[].pendencias_usuario`; o "Bloqueia" das pendências é derivado na geração.
- Caminhos relativos à raiz, com `/`, sem `..`, `.` ou barra inicial.
- Caminhos de `spec`, `codigo` e `testes` existem.
- Exigências de nível, andamento e `criterio_promocao` da tabela acima.
- Todo arquivo `src/**/*.js` consta em `codigo` de alguma entrega (sem código órfão).
- Vistas geradas idênticas ao que `npm run estado` produziria.

Essas verificações são estruturais: não comprovam que o código cumpre o contrato nem que a evidência descrita é verdadeira. A revisão da entrega continua responsável por isso.
