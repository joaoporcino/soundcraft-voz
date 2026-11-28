---
nome: "Envio de canal"
resumo: "Modelo de domínio proposto para envio de canal."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["equipamento-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; entidade e contrato não implementados.
- Integração: Relacionado ao [EquipamentoMesa](equipamento-mesa.md); não representa o SQLite atual.
- Validação: Pesquisa documental; sem validação de implementação, firmware ou mesa física.

# Envio de canal

Um envio representa a contribuição de um canal para uma mixagem. Para o envio comum ilustrado, o par canal e saída identifica um único estado de controle; múltiplos caminhos entre o mesmo par, se uma mesa os suportar, exigirão identificador adicional. A visão por canal e a visão por saída consultam o mesmo envio: não são cópias independentes. Na Ui24R a visão principal tem faders de canal e as visões AUX mostram níveis de envio; o mapeamento do fader principal como envio é uma abstração a confirmar no adapter. Não confundir o fader do envio com o fader geral da saída. Ponto pré/pós-fader e ponto antes/depois do processamento são escolhas distintas quando a mesa as oferece; pré-fader não significa necessariamente sem EQ. Ausência de um envio no estado conhecido não significa nível −∞. A representação de −∞, o tipo numérico e a conversão da escala da mesa permanecem pendentes.

## Pan e relação com a master

O campo `pan` proposto para um envio representa somente um controle próprio da contribuição, caso exista para o canal e o destino. Não copiar o pan da master para o AUX nem presumir independência ou sincronização: a capacidade e o mapeamento do adapter devem descrevê-las quando conhecidos. O manual Ui24R v1.0, seção 4.3, confirma AUX estéreo e vínculo de entradas na tela de envios, mas não esclarece suficientemente se e como o pan de cada envio AUX é independente do pan principal. Teste em mesa ou fonte específica ainda é necessário.

O `pan` de [Canal](canal.md) representa a contribuição para a mixagem principal. A representação do fader principal como envio ainda não foi decidida; se também for adotado um envio para a master, seu pan será uma visão do mesmo controle, não outro valor persistido. Essa relação e as regras de leitura e escrita continuam pendentes. Uma saída mono não implica a existência de pan para sua contribuição.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.envio",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/envio.md",
  "campos": [
    {
      "nome": "canal",
      "tipo": "referencia",
      "restricoes": "canal de origem da contribuicao; Classificação: relação/visão para canal, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "saida",
      "tipo": "referencia",
      "restricoes": "mixagem ou saida logica de destino; Classificação: relação/visão para saida, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "fader",
      "tipo": "controle de nivel",
      "restricoes": "nivel individual da contribuicao; formato, unidade e limites pendentes; Classificação: parâmetro de configuração (nível individual do envio); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "pan",
      "tipo": "controle de posicionamento opcional",
      "restricoes": "pan ou balance proprio desta contribuicao quando a mesa e a via oferecerem controle independente; valor, unidade, faixa e aplicabilidade dependem de capacidade; ausencia ou desconhecimento nao significa centralizado; suporte Ui24R ainda nao comprovado; Classificação: parâmetro de configuração (posicionamento/pan); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "mute",
      "tipo": "controle",
      "restricoes": "disponivel quando suportado; representacao pendente; Classificação: configuração de estado de mute; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "prePosFader",
      "tipo": "controle",
      "restricoes": "quando suportado; ponto relativo ao fader do canal e distinto do ponto de processamento; Classificação: configuração de posição pré/pós-fader; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "pontoCaptacao",
      "tipo": "controle ou referencia",
      "restricoes": "ponto no caminho de sinal quando configuravel; valores dependem da mesa; Classificação: relação/visão para pontoCaptacao, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.canal",
    "modelo.saida_digital"
  ],
  "operacoes": [
    {
      "nome": "configurarNivel",
      "estado": "proposto_incompleto",
      "entrada": "nível desejado para a contribuição e capacidade conhecida",
      "saida": "intenção local de alteração ou recusa",
      "regras": "A contribuição é do par canal e saída. O manual Ui24R descreve faders AUX de contribuição por canal, distintos do fader AUX Master à direita; também descreve envios FX separados. Faixa, resolução, unidade, escala e suporte a menos infinito dependem da mesa e do adapter. Ausência de envio não significa silêncio. A intenção não comprova estado observado ou aplicado e não envia comando físico."
    },
    {
      "nome": "configurarMuteEnvio",
      "estado": "proposto_incompleto",
      "entrada": "estado de mute desejado e capacidade conhecida para o envio",
      "saida": "intenção local de alteração ou recusa",
      "regras": "O manual Ui24R descreve AUX SEND MUTE como silenciamento da contribuição deste canal para o bus AUX selecionado, independente do mute normal do canal. Não confundir com o mute do canal ou controle do master da saída. Suporte e representação variam por mesa; a intenção não comprova estado observado ou aplicado e não envia comando físico."
    },
    {
      "nome": "configurarPrePosFader",
      "estado": "proposto_incompleto",
      "entrada": "modo PRE/POST desejado e capacidade conhecida",
      "saida": "intenção local de alteração ou recusa",
      "regras": "Para AUX na Ui24R, PRE/POST determina a relação do envio com o fader de canal: PRE é o padrão e o fader MIX não afeta o envio; POST pode ser afetado por esse fader. Isso não define se o ponto está antes/depois de EQ ou dinâmica. Opções de outras saídas dependem da mesa. A intenção não comprova estado observado ou aplicado e não envia comando físico."
    }
  ],
  "limitacoes": "Modelo de dominio proposto; nao implementado nem validado em equipamento. Formato de persistencia, metodos e limites dependem de especificacao. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../referencias/Manual.pdf), seções 4.3 e 5.5; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.

A posição normalizada de 0 a 100 é uma proposta condicionada a mapeamento confiável por adapter; não indica porcentagem de dB nem garante silêncio em 0. Faixa em dB, precisão, curva e −∞ dependem da capacidade concreta; ver [arquitetura](../../../arquitetura.md). Assinatura, valores indisponíveis e conversão permanecem pendentes.
