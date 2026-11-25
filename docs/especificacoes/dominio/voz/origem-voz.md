---
nome: "Origem de captura de voz"
resumo: "Contrato proposto de origem de captura de voz."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["../eventos/participante-evento.md", "../acesso/gestao-acesso.md", "../mesa/roteamento-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado aos contratos indicados; não comprova mudança no sistema existente.
- Validação: Conferência documental das decisões do usuário e fontes referenciadas; sem teste físico, driver ou verificação funcional.

# Origem de captura de voz

Representa uma origem de captura de voz configurada para um evento, associando o evento à fonte conhecida, como um microfone e uma via USB da mesa. A pessoa não é proprietária da entrada. A atribuição individual ao participante é registrada no uso do equipamento no evento e pode mudar.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.origem_captura_voz",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/origem-voz.md",
  "campos": [
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "evento a que a origem configurada pertence; exatamente um por origem; formato de identidade pendente"
    },
    {
      "nome": "equipamento",
      "tipo": "referencia a modelo.equipamento",
      "restricoes": "microfone associado quando conhecido; outros dispositivos ainda nao modelados"
    },
    {
      "nome": "usoEquipamento",
      "tipo": "referencia a modelo.uso_equipamento_evento",
      "restricoes": "opcional quando desabilitada; no recorte inicial por microfone, obrigatoria para habilitar comandos, com participante individual e mesmo evento e equipamento; identidade e representacao de ausencia pendentes"
    },
    {
      "nome": "comandosHabilitados",
      "tipo": "booleano",
      "restricoes": "obrigatorio; false impede comandos por esta origem; true nao concede acesso e exige verificacoes de atribuicao e captura; valor inicial e persistencia pendentes"
    },
    {
      "nome": "mesa",
      "tipo": "referencia a modelo.equipamento_mesa",
      "restricoes": "mesa de origem quando aplicavel; obrigatoriedade pendente"
    },
    {
      "nome": "viaCaptura",
      "tipo": "referencia ou identificacao",
      "restricoes": "dispositivo e via de captura USB quando conhecidos; contrato de driver, indices e formato pendentes"
    },
    {
      "nome": "canalCaptura",
      "tipo": "referencia a modelo.canal_captura",
      "restricoes": "via capturada quando associacao for conhecida; para origem remota pode nao haver canal da mesa; cardinalidade pendente"
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.equipamento",
    "modelo.uso_equipamento_evento",
    "modelo.equipamento_mesa",
    "modelo.canal_captura"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Proposta nao implementada; autenticacao, captura, mapeamento USB, revisao e politicas pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `evento` | Referência a `modelo.evento` | Evento ao qual pertence a origem configurada. |
| `equipamento` | referencia a modelo.equipamento | microfone associado quando conhecido; outros dispositivos ainda nao modelados |
| `usoEquipamento` | Referência a `modelo.uso_equipamento_evento` | Necessária para habilitar microfone no recorte inicial; mesmo evento e equipamento, com um participante atribuído. |
| `comandosHabilitados` | Booleano | Indica se a origem está configurada para receber comandos; habilitar não concede permissão nem autentica. |
| `mesa` | referencia a modelo.equipamento_mesa | mesa de origem quando aplicavel; obrigatoriedade pendente |
| `viaCaptura` | Referência ou identificação | Campo anterior de via; relação definitiva com `canalCaptura` ainda pendente. |
| `canalCaptura` | Referência a `modelo.canal_captura` | Via de áudio capturada, quando conhecida. |

## Regras e pendências

A via deve ser obtida e conferida com equipamento, roteamento, driver e captura reais; não inferir índices ou identidade por nome. Para comandos por microfone, no escopo inicial, a origem precisa estar explicitamente habilitada e resolver um único uso com participante, mesmo evento e equipamento, além de caminho verificável. Referência ausente, inconsistente, ambígua ou desatualizada impede processar comandos por essa origem. O vínculo pode mudar durante o evento e precisa ser revalidado. Um microfone associado a alguém não prova quem está falando: a autorização exige identidade ou confirmação conforme política. Microfones de uso coletivo podem constar no evento, mas comandos por microfone compartilhado estão fora do escopo inicial. As propostas de [entrada de áudio](entrada-audio.md) e [canal de captura](canal-captura.md) permitem representar origens locais ou remotas; autenticação, transporte e habilitação de comandos para fontes remotas ainda não foram definidos. O campo `viaCaptura` é mantido para estabilidade do contrato; consolidar sua relação com `canalCaptura` antes de implementar, evitando estado duplicado.

Tipos são conceituais: identidade, obrigatoriedade, nulidade, operações, persistência e transações não estão prontos para implementação. Ausência de informação não comprova estado, permissão ou ligação.


O contrato proposto anteriormente continha `participante`; o campo foi substituído por `evento` conforme decisão do usuário em 24/11/2026. Não havia implementação declarada desse contrato. A entrada física ou dispositivo pode ser reutilizado por eventos diferentes, sem presumir compartilhamento simultâneo.

## Métodos de domínio

Nenhum método próprio independente de CRUD foi definido nesta revisão. Evento e uso do equipamento são referências registradas; a reconciliação das vias e a verificação da atribuição ainda precisam de contrato para métodos próprios. Não há implementação ou exposição decorrente deste registro.

Em 25/11/2026 foram propostos os campos `usoEquipamento` e `comandosHabilitados`; o identificador do contrato foi preservado e não há implementação ou migração correspondente. Antes de implementar, definir a relação entre `viaCaptura` e `canalCaptura`, a evidência necessária para considerar um mapeamento atual, as políticas de identidade e confirmação e o valor inicial da habilitação. Captura pertence ao capturador e sua orquestração; não criar método nesta entidade para iniciar áudio ou identificar o falante sem essas definições.
