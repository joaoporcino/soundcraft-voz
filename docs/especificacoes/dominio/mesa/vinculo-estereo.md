---
nome: "Vínculo entre canais ou saídas"
resumo: "Modelo de domínio proposto para vínculo entre canais ou saídas."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["equipamento-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; entidade e contrato não implementados.
- Integração: Relacionado ao [EquipamentoMesa](equipamento-mesa.md); não representa o SQLite atual.
- Validação: Pesquisa documental; sem validação de implementação, firmware ou mesa física.

# Vínculo entre canais ou saídas

Representa um par vinculado, sem fundir seus membros nem duplicar sua identidade. O usuário deseja que alterações em um acompanhem o outro. A aplicação real depende das regras do equipamento: parâmetros efetivamente vinculados, canais elegíveis, efeitos da ativação, diferenças esquerda/direita e possibilidade de ajuste independente devem ser conferidos no modelo e firmware. Nome, cor, patching físico e todos os processamentos não podem ser presumidos vinculados sem evidência. Vínculo entre fader AUX e master é outra função e não deve ser confundido automaticamente com vínculo estéreo.

## Comportamento documentado e lacunas

No [manual Ui24R v1.0](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), seção 4.2.1, o vínculo de canais de entrada cria par estéreo ímpar/par: o ímpar é esquerdo e o par é direito. Na seção 4.3, canais de entrada vinculados também aparecem vinculados em AUX SENDS, e dois AUX podem ser vinculados em estéreo, com lados esquerdo e direito. A fonte não demonstra uma regra universal de pareamento para outras mesas nem especifica de modo completo quais parâmetros são compartilhados, copiados ou restaurados ao ativar e desfazer o vínculo. Também não confirma suporte ou protocolo do adapter.

`lados` descreve os papéis dos membros quando conhecidos; não confundir com uma posição de pan ajustável. O vínculo de duas saídas lógicas não altera por si o cadastro de portas físicas: o patching é relação separada. Não aplicar ou propagar alterações automaticamente quando regras ou estado forem desconhecidos. A existência de vínculo desejado não comprova vínculo ativo observado.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.vinculo_estereo",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/vinculo-estereo.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "identificador",
      "restricoes": "formato e escopo pendentes; Classificação: identidade da entidade; fonte (gerada pelo sistema ou fornecida pela mesa) não definida. Decidir a autoridade e o mapeamento antes de sincronizar, para evitar colisões ou troca de identidade."
    },
    {
      "nome": "tipo",
      "tipo": "tipo de vinculo",
      "restricoes": "canais ou saidas; representacao pendente; Classificação: dado descritivo/metadado (tipo); fonte de verdade entre cadastro, adapter e mesa ainda não definida. Definir autoridade e atualização para evitar sobrescrita ou valor obsoleto."
    },
    {
      "nome": "membros",
      "tipo": "referencias",
      "restricoes": "exatamente dois canais ou duas saidas da mesma mesa; referencias individuais distintas; elegibilidade depende da capacidade; ordem nao define lado; Classificação: relação/visão para membros, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "lados",
      "tipo": "associacao opcional de referencia de membro a lado",
      "restricoes": "quando conhecidos, dois membros distintos identificados como esquerdo e direito, um de cada; desconhecido nao se infere pela ordem; suporte e leitura dependem da mesa e adapter; Classificação: relação/visão para lados, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "parametrosVinculados",
      "tipo": "conjunto de referencias a parametros",
      "restricoes": "definido pelas capacidades e configuracao observadas; nao presumir que inclui todos os campos; Classificação: relação/visão para parametrosVinculados, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "ativo",
      "tipo": "booleano ou nulo",
      "restricoes": "true: observado ativo; false: observado inativo; null: desconhecido; estado desejado e observacao sao distintos; nao inferir confirmacao; Classificação: configuração de ativação do processamento; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    }
  ],
  "referencias_entidades": [
    "modelo.canal",
    "modelo.saida_digital"
  ],
  "operacoes": [
    {
      "nome": "proporVinculo",
      "estado": "proposto_incompleto",
      "entrada": "tipo, dois membros e capacidade de vínculo conhecida",
      "saida": "intenção local de ativar vínculo ou recusa/desconhecido",
      "regras": "O manual Ui24R (seção 4.2.1) documenta criar canal estéreo a partir de dois canais mono e pares ímpar/par; essa regra é específica da Ui24R. Só propor o vínculo se a capacidade da mesa declarar membros elegíveis e efeitos conhecidos; não inferir regra para outras mesas. A intenção não comprova vínculo observado/ativo e não envia comando físico."
    },
    {
      "nome": "proporAlteracoesParaMembros",
      "estado": "proposto_incompleto",
      "entrada": "membro, parâmetro, valor desejado e descrição de capacidade do vínculo",
      "saida": "alterações locais desejadas para membros identificados ou desconhecido/recusa",
      "regras": "O usuário deseja que alterações em um membro acompanhem o outro, mas o manual Ui24R apenas documenta a criação de par estéreo e não enumera parâmetros propagados. Propor alteração para mais de um membro somente se a capacidade declarar explicitamente parâmetro, membros e regra; com informação desconhecida não inferir espelhamento. Resultado é intenção local, não estado observado/aplicado, e não ativa vínculo nem envia comando físico."
    }
  ],
  "limitacoes": "Modelo de dominio proposto; nao implementado nem validado em equipamento. Formato de persistencia, metodos e limites dependem de especificacao. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../referencias/Manual.pdf), seções 4.2.1; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
