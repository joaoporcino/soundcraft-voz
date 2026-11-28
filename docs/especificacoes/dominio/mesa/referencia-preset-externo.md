---
nome: "Referência externa de preset"
resumo: "Referência proposta a recurso de preset observado fora do sistema."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["preset.md", "equipamento-mesa.md", "../../integracoes/capacidade-mesa.md"]
---
## Situação atual

- Estado: contrato de domínio proposto e incompleto; não implementado.
- Integração: Identifica a ligação de um preset a uma mesa ou mídia, sem manter cópia automática do recurso.
- Validação: revisão documental do manual e das imagens fornecidas pelo usuário; sem teste de aplicação, firmware ou mesa física e sem demonstração de suporte pelo adapter.

# Referência externa de preset

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.referencia_preset_externo",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/referencia-preset-externo.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "identificador interno",
      "restricoes": "obrigatorio e estavel; formato e geracao pendentes; Classificação: identidade/vínculo do cadastro do sistema. Persistência e recuperação após reinício ainda não definidas; definir repositório e regra de atualização para evitar perda ou vínculo obsoleto."
    },
    {
      "nome": "preset",
      "tipo": "referencia a modelo.preset",
      "restricoes": "obrigatoria; exatamente um preset; Classificação: identidade/vínculo do cadastro do sistema. Persistência e recuperação após reinício ainda não definidas; definir repositório e regra de atualização para evitar perda ou vínculo obsoleto."
    },
    {
      "nome": "mesa",
      "tipo": "referencia a modelo.equipamento_mesa",
      "restricoes": "obrigatoria quando recurso vinculado a mesa especifica; para midia independente a identificacao da localizacao ainda precisa de contrato; Classificação: identidade/vínculo do cadastro do sistema. Persistência e recuperação após reinício ainda não definidas; definir repositório e regra de atualização para evitar perda ou vínculo obsoleto."
    },
    {
      "nome": "localizacao",
      "tipo": "tipo de localizacao",
      "restricoes": "obrigatoria; mesa, midia externa, outra ou desconhecida; formato da identificacao concreta pendente; Classificação: identidade/vínculo do cadastro do sistema. Persistência e recuperação após reinício ainda não definidas; definir repositório e regra de atualização para evitar perda ou vínculo obsoleto."
    },
    {
      "nome": "banco",
      "tipo": "texto",
      "restricoes": "opcional; Factory, User ou valor nativo observado quando aplicavel; nao presume disponibilidade ou permissao; Classificação: metadado observado do preset externo; fonte é o adapter quando disponível. Retenção e nova leitura após desconexão/reinício pendentes; definir política para não tratar observação antiga como atual."
    },
    {
      "nome": "tipoExterno",
      "tipo": "texto",
      "restricoes": "opcional; categoria nativa apresentada pela integracao; ausente significa desconhecido; Classificação: metadado observado do preset externo; fonte é o adapter quando disponível. Retenção e nova leitura após desconexão/reinício pendentes; definir política para não tratar observação antiga como atual."
    },
    {
      "nome": "nomeExterno",
      "tipo": "texto",
      "restricoes": "opcional; nome nativo observado; mutavel e nao chave primaria; ausencia significa desconhecido; Classificação: metadado observado do preset externo; fonte é o adapter quando disponível. Retenção e nova leitura após desconexão/reinício pendentes; definir política para não tratar observação antiga como atual."
    },
    {
      "nome": "identificadorExterno",
      "tipo": "texto opaco",
      "restricoes": "opcional; fornecido pela integracao somente se conhecido; escopo, estabilidade e unicidade a verificar; Classificação: metadado observado do preset externo; fonte é o adapter quando disponível. Retenção e nova leitura após desconexão/reinício pendentes; definir política para não tratar observação antiga como atual."
    },
    {
      "nome": "estadoObservacao",
      "tipo": "estado de observacao",
      "restricoes": "observado, desatualizado, nao encontrado ou desconhecido; fonte e instante da observacao necessarios; nao encontrado nao comprova exclusao; Classificação: estado da observação externa; fonte é o adapter quando disponível. Retenção e nova leitura após desconexão/reinício pendentes; definir política para não tratar observação antiga como atual."
    },
    {
      "nome": "observadoEm",
      "tipo": "instante",
      "restricoes": "opcional; data/hora da ultima observacao conhecida; formato e politica pendentes; Classificação: estado da observação externa; fonte é o adapter quando disponível. Retenção e nova leitura após desconexão/reinício pendentes; definir política para não tratar observação antiga como atual."
    }
  ],
  "referencias_entidades": [
    "modelo.preset",
    "modelo.equipamento_mesa"
  ],
  "operacoes": [
    {
      "nome": "avaliarIdentificacao",
      "estado": "proposto_incompleto",
      "entrada": "dados externos observados",
      "saida": "correspondencia, divergencia ou desconhecido",
      "regras": "Somente compara evidencias conhecidas; nome ou semelhanca isolada nao estabelecem identidade estavel; resolucao de ambiguidade pendente."
    }
  ],
  "limitacoes": "Proposta nao implementada; sem garantia de acesso, listagem, existencia, unicidade, identificacao por nome, disponibilidade ou capacidade do adapter."
}
```

Cada referência pertence a exatamente um [preset](preset.md); um preset pode ter zero ou mais referências. O identificador interno e os dados de vínculo são cadastros persistentes; banco, nome, tipo e localização são informações provenientes de observação externa que podem ficar desatualizadas. `estadoObservacao` é estado de observação sujeito a expiração; persistência da última observação e política de atualização são pendentes, sem tratá-la como estado atual garantido.

Factory/User identifica banco quando conhecido, enquanto localização identifica mesa ou mídia: são propriedades distintas. A combinação mesa, tipo, banco e nome é apenas pista de resolução, não chave confiável ou prova de continuidade após renomeação. Outros clientes podem alterar ou excluir recursos; uma referência não encontrada deve ser sinalizada, sem apagar automaticamente o vínculo com pessoa ou presumir identidade de um novo recurso com mesmo nome. Identificação da mídia, conflitos de renomeação, simultaneidade, reconciliação, associação a preset interno e política de resolução permanecem pendentes. A existência de conteúdo local é independente da existência da referência externa.## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.
