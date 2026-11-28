---
nome: "Origem de comando por microfone da mesa"
resumo: "Implementação proposta de origem de comando para microfone conectado à mesa e via de captura verificável."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["origem-voz.md", "canal-captura.md", "../eventos/uso-equipamento-evento.md", "../mesa/roteamento-mesa.md"]
---
## Situação atual

- Estado: implementação de domínio proposta; não implementada como classe ou persistência.
- Integração: implementa a interface [origem de comando de voz](origem-voz.md); depende de uso do equipamento e de canal de captura.
- Validação: decisão documental; sem teste de driver, mapeamento de áudio ou mesa física.

# Origem de comando por microfone da mesa

Vincula uma origem configurada no evento ao uso de um microfone e à via pela qual seu áudio chega ao computador. Os campos comuns `evento` e `comandosHabilitados` pertencem à interface e não são copiados no contrato específico abaixo.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.origem_voz_microfone_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/origem-microfone-mesa.md",
  "campos": [
    {
      "nome": "usoEquipamento",
      "tipo": "referencia a modelo.uso_equipamento_evento",
      "restricoes": "necessaria para habilitar comandos; uso do mesmo evento com um participante individual e equipamento do tipo microfone; identidade do uso e nulidade quando desabilitada pendentes; Classificação: vínculo de evento configurado explicitamente; fonte: seleção do usoEquipamento; decisão proposta: reter a referência entre sessões; mecanismo/esquema não implementados; revalidar evento, participante e equipamento antes do uso e invalidar pedidos pendentes após mudança; identidade e recuperação pendentes."
    },
    {
      "nome": "canalCaptura",
      "tipo": "referencia a modelo.canal_captura",
      "restricoes": "necessaria para habilitar comandos; via recebida pelo computador com caminho verificavel ate o microfone; identidade e nulidade quando desabilitada pendentes; Classificação: vínculo configurado explicitamente para o evento; fonte: associação confirmada entre o microfone e um canal descoberto pelo provider/driver, não seleção do evento como fonte do hardware; decisão proposta: reter a referência entre sessões; mecanismo/esquema não implementados; após reinício, redescobrir o canal e revalidar sua identidade/mapeamento; se não puder resolver, manter vínculo desconhecido e impedir processamento de comandos, sem reescrever automaticamente a habilitação cadastrada; identidade estável e recuperação pendentes."
    }
  ],
  "referencias_entidades": [
    "modelo.origem_captura_voz",
    "modelo.uso_equipamento_evento",
    "modelo.canal_captura"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Proposta nao implementada; verificacao de microfone, mapeamento USB e roteamento, validade da evidencia, revisoes e confirmacao pendentes. Atribuicao nao autentica o falante."
}
```

## Regras e responsabilidades

- O equipamento e o participante são resolvidos em `usoEquipamento`; não são campos duplicados. O uso deve pertencer ao evento indicado pela interface. Uma alteração da atribuição precisa invalidar ou revalidar pedidos ainda pendentes antes da execução; o mecanismo de concorrência permanece pendente.
- O áudio é recebido em `canalCaptura`. Sua associação ao canal da mesa e o caminho até o microfone dependem de mapeamento e evidência verificáveis de roteamento, dispositivo, driver e configuração; não inferir por índices ou nomes. A mesa não é uma cópia de campo aqui. O canal de processamento da mesa e a via de captura do computador são conceitos distintos.
- Para habilitar comandos, os vínculos de uso e captura devem ser inequívocos, atuais e verificáveis, com participante individual. Microfone coletivo pode existir no evento, mas comandos por ele estão fora do recorte inicial. A origem desabilitada não autoriza comandos; o tratamento de campos ausentes na configuração desabilitada ainda precisa ser definido.
- Atribuir um microfone a alguém não comprova quem fala. Por decisão do usuário, o executor resolve o ator a partir da última atribuição persistida sem autenticar o falante; depois verifica ACL, confirmação e revisão segundo suas políticas. Nenhum valor da LLM ou habilitação do vínculo concede acesso por si só.

O vínculo é uma configuração proposta: não prova que o sinal esteja chegando, que o falante esteja autenticado ou que o comando tenha sido aplicado. A decisão proposta é reter os vínculos explicitamente configurados entre sessões; mecanismo, esquema, identidade estável e recuperação de referências ainda não estão implementados. Após reinício, a referência a `canalCaptura` precisa ser resolvida contra canais redescobertos pelo provider/driver e revalidada com evidência atual; sem correspondência verificável, permanece desconhecida e não habilita comandos. Operações de cadastro, valor inicial da habilitação, revisões e critérios de atualidade permanecem pendentes. Não há implementação de outras origens neste documento.
## Ciclo de vida comum

Decisão: reter configuração e vínculos explícitos entre sessões; o mecanismo e o esquema não estão implementados. Referências a hardware são resolvidas novamente após reinício ou reconexão; sem vínculo verificável comandos não são habilitados. O ator para ACL é o participante da atribuição persistida, sem autenticação do falante; autoria real e consentimento não são comprovados.
