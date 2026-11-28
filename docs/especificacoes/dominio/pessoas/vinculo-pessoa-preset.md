---
nome: "Vínculo de pessoa e preset"
resumo: "Associação proposta de pessoa a preset de mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["pessoa.md", "../mesa/preset.md", "../../aplicacao/casos-uso-pessoas-eventos.md"]
---
## Situação atual

- Estado: contrato de domínio proposto e incompleto; não implementado.
- Integração: Associação persistente própria do sistema entre pessoa e preset; não integra automaticamente a escala ou estado da mesa.
- Validação: revisão documental do manual e das imagens fornecidas pelo usuário; sem teste de aplicação, firmware ou mesa física e sem demonstração de suporte pelo adapter.

# Vínculo de pessoa e preset

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.vinculo_pessoa_preset",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/pessoas/vinculo-pessoa-preset.md",
  "campos": [
    {
      "nome": "pessoa",
      "tipo": "referencia a modelo.pessoa",
      "restricoes": "obrigatoria; exatamente uma pessoa existente; Classificação: persistido (proposto), referência do vínculo atual; identidade da pessoa não é autenticada por esta associação."
    },
    {
      "nome": "preset",
      "tipo": "referencia a modelo.preset",
      "restricoes": "obrigatoria; exatamente um preset existente; Classificação: persistido (proposto), referência do vínculo atual; não aplica nem altera o preset."
    },
    {
      "nome": "observacao",
      "tipo": "texto",
      "restricoes": "opcional; contexto ou justificativa fornecida; limites pendentes; Classificação: persistido (proposto) como dado do vínculo; origem: anotação configurada."
    }
  ],
  "referencias_entidades": [
    "modelo.pessoa",
    "modelo.preset"
  ],
  "operacoes": [
    {
      "nome": "correspondePessoaPreset",
      "estado": "proposto_incompleto",
      "entrada": "referencias de pessoa e preset",
      "saida": "verdadeiro ou falso",
      "regras": "Consulta o par associado; nao altera a mesa nem concede acesso; identidade e erros pendentes."
    }
  ],
  "limitacoes": "Contrato nao implementado; identidade, exclusao, autorizacao, revisao e persistencia executaveis pendentes."
}
```

## Persistência e ciclo de vida dos campos

O vínculo atual e sua observação têm persistência proposta; restaurar vínculos após reinício é requisito geral, ainda sem implementação. O escopo exato de recuperação deste vínculo e o tratamento de pessoa/preset indisponível continuam pendentes. Alterar ou remover a associação atualiza o vínculo; este contrato não registra histórico, aplica preset ou autentica pessoa. As entidades referenciadas mantêm ciclo de vida próprio.


O vínculo associa exatamente uma [pessoa](pessoa.md) e um [preset](../mesa/preset.md); cada pessoa e cada preset podem ter zero ou mais vínculos. Não duplicar o mesmo par. A observação é opcional e persistente com o vínculo; origem e revisão do cadastro devem ser definidas antes da implementação.

A associação serve para localizar ou sugerir presets, sem aplicar automaticamente, fixar canal, atribuir exclusividade ou conceder autorização. Desvincular remove apenas a associação; não remove preset nem recurso externo. Não apagar automaticamente o vínculo quando uma referência externa estiver indisponível. Políticas de exclusão de pessoa/preset, histórico, revisões e referência indisponível ainda precisam de contrato. Não presumir que o vínculo represente atribuição ativa de participante em evento.
