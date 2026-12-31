---
nome: "Especificações de domínio"
resumo: "Índice das especificações propostas e referências separadas do banco existente."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../historico/sistema-anterior/mapa-dados-sqlite.md", "formato.md", "../../historico/sistema-anterior/dominio/pessoas/pessoa.md"]
---
## Situação atual

- Entregas: INFRA-DOCS-CHECK, PILOTO-REGISTRO

# Especificações de domínio

O [mapa gerado](mapa-gerado.md) reúne contratos propostos e persistidos por estado, e o [formato](formato.md) orienta os documentos. O [inventário do banco existente](../../historico/sistema-anterior/dominio/README.md) é separado das propostas e não determina o novo modelo. Os grupos são provisórios; o modelo futuro de áudio, interfaces e casos de uso permanece incompleto. Para fluxos completos consulte as especificações existentes.

O [inventário de métodos](inventario-metodos.md) relaciona os contratos de entidades, candidatos e estruturas embutidas revisadas. As operações são assinaturas conceituais incompletas, não operações implementadas ou habilitadas em interfaces. Tipos, erros, efeitos, capacidades e regras ainda exigem revisão. Os documentos de gestão de acesso e recursos de agrupamento descrevem conceitos gerais, e não são contratos de entidade adicionais.

## Evento

- [Evento — modelo proposto](eventos/evento.md): equipe, estado configurável e uso de equipamentos; etapas ainda em discussão.
- [Calendário](eventos/calendario.md): ocorrências com início e fim e evento atual; TUI e voz pendentes.
- [Participante](eventos/participante-evento.md), [uso de equipamento](eventos/uso-equipamento-evento.md), [etapa](eventos/etapa.md) e [origem de captura de voz](voz/origem-voz.md) — propostas não implementadas.

- [Vínculo de pessoa e preset](pessoas/vinculo-pessoa-preset.md): associação proposta, sem aplicação automática.

## Captura de áudio

- [Entrada de áudio](voz/entrada-audio.md), [canal de captura](voz/canal-captura.md) e [origem de voz](voz/origem-voz.md): contratos propostos para fontes locais e remotas, sem afirmar implementação. A origem é interface de vínculo; a [origem por microfone da mesa](voz/origem-microfone-mesa.md) é a implementação inicial proposta. A [interface de captura](../integracoes/capturador-audio.md) é um componente de integração separado.

## Acesso

- [Gestão de acesso](acesso/gestao-acesso.md), [permissão](acesso/permissao.md) e [regra de acesso](acesso/regra-acesso.md) — propostas em construção.
- [Executor de operações autorizadas](../aplicacao/executor-operacoes.md) — componente de aplicação proposto, não uma entidade de domínio.

## Registro e análise de dados

- [Registro operacional](analise/registro-operacional.md) define o histórico de pedidos e ciclos e a consulta pela ACL comum.
- [Sugestão de EQ por curva-alvo](analise/sugestao-equalizacao.md) define a medição, a diferença contra o alvo e os limites da proposta, sem escrita.
- [Aviso de microfonia](analise/aviso-microfonia.md) define o pico persistente e crescente e o limite de falsos alarmes, sem escrita.

## Pessoas e equipes

- [Pessoa](pessoas/pessoa.md), [Equipe](pessoas/equipe.md) e [Papel](pessoas/papel.md) — contratos do modelo desejado, ainda em construção. Seus equivalentes no banco anterior estão documentados no [cadastro atual](../../historico/sistema-anterior/dominio/README.md).

## Equipamentos e mesa

- [Equipamento](equipamentos/equipamento.md) — contrato proposto e, em seção separada, tabela atual `equipment`.
- [Conjunto de equipamentos](equipamentos/conjunto-equipamentos.md) — contrato a implementar.

Modelo futuro em definição, ainda não implementado: [equipamento de entrada](equipamentos/equipamento-entrada.md), [equipamento de saída](equipamentos/equipamento-saida.md), [EquipamentoMesa](mesa/equipamento-mesa.md) e [equipamento conector](equipamentos/equipamento-conector.md). A porta embutida está descrita em [Equipamento](equipamentos/equipamento.md). Esses documentos não descrevem tabelas existentes nem estabelecem novos domínios. O modelo de mesa inclui [canal](mesa/canal.md), [entrada digital](mesa/entrada-digital.md), [saída digital](mesa/saida-digital.md), [envio](mesa/envio.md), [vínculo estéreo](mesa/vinculo-estereo.md) e [roteamento](mesa/roteamento-mesa.md); todos estão em construção.

[Preset](mesa/preset.md) e [referência externa de preset](mesa/referencia-preset-externo.md) — contratos propostos para o cadastro e identificação em mesa ou mídia.

[Configuração salva](mesa/configuracao-salva.md) e [coleção nativa](mesa/colecao-configuracoes.md) — propostas neutras e comparação documental de recursos nativos.

[Capacidade da mesa](../integracoes/capacidade-mesa.md) e grupos propostos de [mute](mesa/grupos/grupo-mute.md), [visualização](mesa/grupos/grupo-view.md), [VCA](mesa/grupos/grupo-vca.md), [subgrupo](mesa/grupos/subgrupo.md) e [automix](mesa/grupos/grupo-automix.md). Nenhum comprova suporte implementado.

### Processamentos de áudio

Contratos propostos: [equalizador paramétrico](mesa/processamentos/equalizador.md), [equalizador gráfico](mesa/processamentos/equalizador-grafico.md), [banda](mesa/processamentos/banda-equalizacao.md), [passa-altas](mesa/processamentos/passa-altas.md), [passa-baixas](mesa/processamentos/passa-baixas.md), [gate](mesa/processamentos/gate.md), [compressor](mesa/processamentos/compressor.md), [de-esser](mesa/processamentos/de-esser.md) e [processador de efeito](mesa/processamentos/processador-efeito.md). Eles não declaram classes, adapter nem persistência implementados.

## Conexões físicas

Modelos propostos: [conexão externa de portas](instalacao/conexao-portas.md) e [via interna](instalacao/via-interna.md). Eles não substituem automaticamente as tabelas atuais.

O [cadastro físico atual](../../historico/sistema-anterior/dominio/README.md) possui documentos separados e não estabelece automaticamente a estrutura futura.

