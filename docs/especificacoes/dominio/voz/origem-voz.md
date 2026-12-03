---
nome: "Origem de comando de voz"
resumo: "Interface proposta para vínculos de origem de comandos de voz configurados por evento."
status: "em_construcao"
ultima_alteracao: "2026-12-03"
links_referencia: ["origem-microfone-mesa.md", "../eventos/evento.md", "../acesso/gestao-acesso.md", "../../integracoes/capturador-audio.md"]
---
## Situação atual

- Entregas: VOZ-ORIGEM

# Origem de comando de voz

Uma origem configura, para um evento, um vínculo por meio do qual áudio pode ser usado para solicitar comandos. Esta interface descreve somente dados comuns; cada implementação especifica como relacionar a fonte de áudio e sua atribuição. Não cadastra celular ou tablet nem presume que futuras fontes estejam ligadas a uma mesa.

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
      "restricoes": "obrigatoria; exatamente um evento por origem configurada; Classificação: vínculo explicitamente configurado; fonte: evento selecionado para configurar a origem; decisão proposta: reter vínculo entre sessões; mecanismo/esquema e identidade pendentes; validar escopo ao recuperar."
    },
    {
      "nome": "comandosHabilitados",
      "tipo": "booleano",
      "restricoes": "obrigatorio; false impede comandos pela origem; true nao autentica nem concede acesso e exige verificacoes da implementacao e politica local; Classificação: configuração explícita de habilitação, não prova de consentimento/autorização; fonte: ação autorizada; decisão de retenção, autoria, consentimento, valor inicial, revogação e mecanismo/esquema pendentes; ausência não habilita."
    }
  ],
  "referencias_entidades": [
    "modelo.evento"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Interface proposta nao implementada; identidade, discriminacao das implementacoes, persistencia, metodo, autenticacao e revisoes pendentes."
}
```

## Relações e regras

A implementação por microfone referencia o uso do equipamento no evento e o canal de captura; equipamento e participante são obtidos pelo uso. Por decisão do usuário, aplica-se o perfil do participante da última atribuição persistida, sem autenticar o falante; mudança explícita exige revalidação. Isso não comprova quem falou: qualquer pessoa no microfone pode usar os acessos associados. A autorização e a revalidação pertencem à [gestão de acesso](../acesso/gestao-acesso.md) e ao executor.

A [interface de captura](../../integracoes/capturador-audio.md) descreve como obter o áudio, não substitui esta interface de domínio nem identifica o falante. O harness interpreta texto e não concede autorização. Uma implementação futura de origem pode ter outro modo de vínculo, ainda não especificado. O tipo discriminador e a identidade permanecem pendentes. A decisão proposta é reter vínculos configurados entre sessões; mecanismo e esquema de persistência não estão implementados.

## Palavra de comando no M4

A aplicação habilita a palavra de comando apenas durante a passagem de som e para origens de voz habilitadas. Uma etapa desconhecida ou fora da passagem mantém o acionamento desabilitado. A etapa e a palavra ouvida não concedem permissões. A execução segue as verificações de origem, ator, alvo e ACL. A origem confiável da etapa e o mecanismo de detecção ainda precisam ser definidos. O [roteiro T9](../../../avaliacoes.md#t9--palavra-de-comando-na-passagem-de-som) avalia a ativação e a desativação.

## Histórico da decisão

O contrato proposto anteriormente continha `equipamento`, `usoEquipamento`, `mesa`, `viaCaptura` e `canalCaptura` diretamente na origem genérica. Em 27/11/2026, a origem foi refinada para interface comum; `usoEquipamento` e `canalCaptura` passaram ao contrato específico. Equipamento é obtido do uso; mesa e caminho devem ser verificados pelo mapeamento de captura e roteamento; `viaCaptura` deixa de ser campo independente para evitar duplicar `canalCaptura`. Não há migração executada nem equivalência presumida com tabelas existentes. O ID `modelo.origem_captura_voz` permanece para o mesmo conceito de origem configurada, agora com fronteira de interface explicitada.

## Ciclo de vida comum

Decisão proposta: reter configuração e vínculos explícitos entre sessões; mecanismo e esquema de persistência não estão implementados. Estado operacional observado permanece separado do cadastro, não recebe valor padrão e deve ser redescoberto/sincronizado após reinício ou reconexão. Ausência de observação permanece desconhecida; isso não define por si só retenção de consentimento, autoria ou habilitação.

## Métodos de domínio

Nenhum método próprio foi definido. A identificação e a autorização do solicitante, a captura e o despacho são responsabilidades externas; contratos executáveis e métodos comuns exigem definição posterior.
