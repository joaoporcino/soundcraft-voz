---
nome: "Registro operacional e análise de dados"
resumo: "Domínio do histórico de pedidos do Soundcraft, com consulta e análise sujeitas à ACL."
status: "em_construcao"
ultima_alteracao: "2026-12-11"
links_referencia: ["../../../arquitetura.md", "../../aplicacao/piloto-voz-retorno.md", "../../harness-interpretacao.md", "../acesso/gestao-acesso.md"]
---

## Situação atual

- Entregas: PILOTO-REGISTRO

# Registro operacional e análise de dados

## Registro do pedido

O histórico associa cada pedido aos eventos da transcrição, interpretação, autorização e execução. O domínio define a identidade, a ordem e o significado desses dados. Os [eventos do harness](../../harness-interpretacao.md#eventos-de-interpretação) são uma das entradas do histórico.

O recorte do piloto persiste um objeto por pedido concluído. Cada linha traz a versão de armazenamento `soundcraft.registro_operacional.v1`. O [evento simulado](../../aplicacao/piloto-voz-retorno.md#registro-por-pedido-simulado) continua disponível como projeção para os testes existentes.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.registro_operacional",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/analise/registro-operacional.md",
  "campos": [
    {
      "nome": "pedido_id",
      "tipo": "identificador",
      "restricoes": "obrigatório; estável e único no histórico; correlaciona as etapas do mesmo pedido"
    },
    {
      "nome": "iniciado_em",
      "tipo": "texto",
      "restricoes": "obrigatório; instante em UTC no formato ISO 8601"
    },
    {
      "nome": "origem",
      "tipo": "texto",
      "restricoes": "obrigatório no piloto; cli ou simulacao"
    },
    {
      "nome": "evento_id",
      "tipo": "referencia",
      "restricoes": "opcional; usar quando houver evento identificado, sem inferir vínculo ausente",
      "referencia": "modelo.evento"
    },
    {
      "nome": "pessoa_id",
      "tipo": "referencia",
      "restricoes": "opcional; ator associado ao pedido, quando conhecido",
      "referencia": "modelo.pessoa"
    },
    {
      "nome": "papeis",
      "tipo": "lista",
      "restricoes": "opcional; IDs dos papéis do ator no evento consultados na gravação, quando conhecidos"
    },
    {
      "nome": "pedido_original_id",
      "tipo": "identificador",
      "restricoes": "opcional; identifica o pedido original na restauração associada, quando registrado"
    },
    {
      "nome": "intencao",
      "tipo": "texto",
      "restricoes": "opcional; valor tipado pelo catálogo usado na execução, quando disponível"
    },
    {
      "nome": "alvo",
      "tipo": "objeto",
      "restricoes": "opcional; identifica o recurso resolvido localmente; para envio do piloto, canal e AUX com índices iniciados em 1"
    },
    {
      "nome": "anterior",
      "tipo": "numero",
      "restricoes": "opcional; valor anterior observado no controle de nível"
    },
    {
      "nome": "posterior",
      "tipo": "numero",
      "restricoes": "opcional; valor posterior efetivamente observado no controle de nível"
    },
    {
      "nome": "unidade",
      "tipo": "texto",
      "restricoes": "obrigatório quando anterior ou posterior estiver presente; a unidade segue o contrato do controle"
    },
    {
      "nome": "resultado",
      "tipo": "texto",
      "restricoes": "obrigatório no desfecho; conserva a distinção do contrato de origem entre recusa, efeito observado e resultado desconhecido"
    },
    {
      "nome": "motivo",
      "tipo": "texto",
      "restricoes": "opcional; código estruturado de falha, recusa ou cancelamento, quando disponível"
    },
    {
      "nome": "ciclos",
      "tipo": "lista",
      "restricoes": "obrigatório; pode estar vazia; eventos estruturados na ordem do pedido, descritos abaixo"
    }
  ],
  "limitacoes": [
    "Na CLI do piloto, a concessão de consulta cabe ao administrador. O arquivo aplica a política de retenção do piloto. O registro simulado atual tem uma projeção própria."
  ]
}
```

A simulação de voz registra a entrada e as etapas efetivamente alcançadas. Cada ciclo tem ordem no pedido, instante UTC, etapa (`entrada`, `transcricao`, `interpretacao`, `autorizacao` ou `execucao`) e resultado estruturado. Pode incluir posição no plano, motivo, duração em milissegundos, provedor, modelo efetivo e contagens de tokens inteiras não negativas quando conhecidas. Custo estimado e cobrança observada têm significados distintos. Áudio bruto, credenciais e conteúdo bruto do provedor ficam fora do histórico. O recorte atual do piloto usa `guardar_texto: false`.

## Consulta e análise

A consulta do piloto restringe a saída a um evento por vez. O evento informado ou o último evento registrado define o contexto. Filtros opcionais incluem pedido, resultado e limites inclusivos de data e hora UTC. Intervalo invertido ou data inválida gera recusa. O caso de uso recebe o ator de um contexto confiável, usa a [ACL comum](../acesso/gestao-acesso.md) para autorizar escopo e campos e consulta a porta de persistência. A autorização dos campos também vale para filtros e agrupamentos. A concessão `historico_consultar_piloto`, com escopo `{recurso: "historico"}` no evento e papel `administrador`, permite todos os campos do formato do piloto, que exclui texto e áudio. A semeadura inicial concede esse acesso ao administrador do evento. A consulta revalida papel e revisão da ACL antes da publicação. Agregações futuras usarão a mesma política.

No piloto, a CLI é operada pelo operador de som com perfil administrador. A consulta ao histórico requer concessão explícita desse perfil pela ACL comum. Concessões para perfis de outras interfaces ficam para a definição de cada interface. O expurgo automático ocorre na inicialização do repositório, segundo a política do piloto. A execução ou a restauração de uma operação usa sua própria concessão.

## Camadas e validação

Os casos de uso ficam na aplicação. O adapter JSONL do piloto e a futura implementação SQLite ficam em integrações, atrás da mesma porta de persistência. As permissões do sistema operacional protegem o acesso direto aos arquivos; a ACL do Soundcraft controla a leitura pela aplicação.

Validar com registros fictícios, incluindo pedido com vários ciclos, recusa sem efeito, consulta e agrupamento negados, mudança de concessão durante leitura e expurgo somente pela política aprovada.
