---
nome: "Roteamento da mesa"
resumo: "Modelo de domínio proposto para roteamento da mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-13"
links_referencia: ["equipamento-mesa.md"]
---
## Situação atual

- Entregas: SOUNDCRAFT-FX-PATCH-MATRIZ, MESA-PATCH-CADASTRO

# Roteamento da mesa

Um roteamento relaciona pontos de sinal compatíveis. Exemplos: porta física de entrada para entrada digital; mixagem para porta física de saída; origem ou ponto de captação para uma via USB DAW; via USB de retorno para uma entrada da mesa. A porta USB pode transportar múltiplas vias em ambos os sentidos. A direção da porta, número de vias e possibilidades de patch dependem do equipamento e da configuração. Não impor uma cardinalidade universal um-para-um nem assumir que toda via USB é uma saída com fader próprio. Identificação das portas embutidas, critérios de compatibilidade, ciclos e regras de alteração ainda precisam ser especificados.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.roteamento_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/roteamento-mesa.md",
  "campos": [
    {
      "nome": "origem",
      "tipo": "referencia a ponto de sinal",
      "restricoes": "porta, canal, mixagem ou ponto suportado; tipo e identidade dependem do equipamento; Classificação: relação/visão para origem, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "destino",
      "tipo": "referencia a ponto de sinal",
      "restricoes": "entrada digital, porta ou fluxo suportado; tipo e identidade dependem do equipamento; Classificação: relação/visão para destino, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "pontoCaptacao",
      "tipo": "referencia ou valor",
      "restricoes": "quando aplicavel; ponto de sinal e dependencia de fader conforme mesa e configuracao; Classificação: relação/visão para pontoCaptacao, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "via",
      "tipo": "identificacao de via",
      "restricoes": "quando aplicavel em interface multicanal; formato e escopo pendentes; Classificação: relação/visão para via, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.entrada_digital",
    "modelo.saida_digital",
    "modelo.canal"
  ],
  "operacoes": [
    {
      "nome": "correspondeExtremos",
      "estado": "proposto_incompleto",
      "entrada": "origem e destino",
      "saida": "resultado de correspondência ou desconhecido",
      "regras": "Compara extremos registrados; não prova que o patch físico esteja aplicado ou que exista relação 1:1."
    }
  ],
  "limitacoes": "Modelo de dominio proposto; nao implementado nem validado em equipamento. Formato de persistencia, metodos e limites dependem de especificacao. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Cadastro do patch observado

O recorte Ui24R usa números de 1 para cima na fronteira da aplicação. Uma rota de `entrada` liga um destino digital de 1 a 24 a uma origem física de 1 a 20. Uma rota de `aux` liga um destino físico de 1 a 10 a uma origem AUX digital de 1 a 10. `origem: null` representa ausência de rota indicada pelo equipamento. Origem de outro tipo, chave ausente ou valor malformado deixa o destino indisponível para cadastro e preserva eventual rota cadastrada. Uma origem pode alimentar mais de um destino.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.patch_mesa_cadastrado",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/roteamento-mesa.md",
  "campos": [
    {"nome": "mesa", "tipo": "identificador", "restricoes": "Obrigatório. ID estável de equipamento de mesa ativo. Chave de um patch por mesa."},
    {"nome": "revisao", "tipo": "inteiro", "restricoes": "Obrigatório. Avança após gravação. Revisão 0 representa ausência de cadastro na consulta."},
    {"nome": "rotas", "tipo": "lista de objetos", "restricoes": "Obrigatória. Campos tipo (entrada ou aux), destino (inteiro) e origem (inteiro ou nulo). O par tipo e destino é único. Uma origem nula registra desligamento explícito. Os limites são definidos pelo recorte Ui24R acima."}
  ],
  "referencias_entidades": ["modelo.equipamento_mesa", "modelo.roteamento_mesa", "modelo.conexao_mesa"]
}
```

O adapter identifica as chaves de fonte `i.N.src` e `hwoutaux.N.src` no protocolo da Ui24R. `hw.N` e `a.N` indicam as origens admitidas, respectivamente. `none` e valor vazio representam desligamento explícito no recorte. Os demais formatos não integram este cadastro. Número igual entre origem e destino não é pressuposto.

`instalacao patch consultar --mesa ID` lê a revisão e as rotas persistidas. Em `mesa acompanhar`, `{"acao":"revisar_patch"}` mostra a diferença entre rotas cadastradas e as disponíveis na geração atual. Para gravar, envie `{"acao":"confirmar_patch","proposta":"ID"}` com a proposta emitida pela mesma sessão. A ação exige operador local e uma proposta ainda atual. O patch observado deve continuar na mesma geração e revisão de observação. O adapter confere as revisões do patch e da conexão sob a trava de escrita. Uma mudança, desconexão ou confirmação vencida exige nova revisão. Campos operacionais como fader e mute não modificam a revisão de patch.

O [adapter JSON](../../aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json) guarda o conjunto de rotas confirmadas por ID de mesa e revisão. Alterações preservam destinos desconhecidos, e a consulta de um patch ainda ausente retorna revisão zero. Falha ou recusa preservam o último cadastro.

No adapter SQLite experimental, a primeira gravação válida do patch migra o schema v4 para v5 na mesma transação.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

O método no contrato compara apenas extremos declarados da relação; não valida compatibilidade de tipos, direção, capacidade nem patch instalado. Não há base suficiente para propor um validador de compatibilidade até que o contrato de pontos de sinal e a matriz de capacidade definam esses aspectos. Esse método proposto é independente do cadastro de patch acima. O método não persiste nem envia comandos.
