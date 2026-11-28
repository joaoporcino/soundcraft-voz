---
nome: "Preset de mesa"
resumo: "Contrato proposto para configurações reutilizáveis de canal ou processamento."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["referencia-preset-externo.md", "configuracao-salva.md", "../pessoas/vinculo-pessoa-preset.md", "../../aplicacao/casos-uso-mesa-detalhados.md", "../../../referencias/presets-demo-ui24r/eq.png"]
---
## Situação atual

- Estado: contrato de domínio proposto e incompleto; não implementado.
- Integração: Relaciona referências externas, pessoa, capacidades e MESA-29; não equivale automaticamente a configuração salva de show ou snapshot.
- Validação: revisão documental do manual e das imagens fornecidas pelo usuário; sem teste de aplicação, firmware ou mesa física e sem demonstração de suporte pelo adapter.

# Preset de mesa

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.preset",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/preset.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "identificador interno",
      "restricoes": "obrigatorio e estavel; formato e geracao pendentes; nome externo nao identifica o registro; Classificação: dado do cadastro de preset no sistema (id); não é estado observado nem configuração aplicada na mesa. Persistência/revisão pendentes; definir repositório e política de atualização."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "obrigatorio; nome de apresentacao proprio do sistema; limites e comparacao pendentes; Classificação: dado do cadastro de preset no sistema (nome); não é estado observado nem configuração aplicada na mesa. Persistência/revisão pendentes; definir repositório e política de atualização."
    },
    {
      "nome": "escopo",
      "tipo": "tipo de escopo",
      "restricoes": "obrigatorio; canal, equalizador_canal, gate, compressor, digitech, efeito, equalizador_grafico, afs2 ou outro tipo reconhecido; escopo do gerenciador nao comprova parametros afetados; Classificação: dado do cadastro de preset no sistema (escopo); não é estado observado nem configuração aplicada na mesa. Persistência/revisão pendentes; definir repositório e política de atualização."
    },
    {
      "nome": "descricao",
      "tipo": "texto",
      "restricoes": "opcional; descricao para o operador; limites pendentes; Classificação: dado do cadastro de preset no sistema (descricao); não é estado observado nem configuração aplicada na mesa. Persistência/revisão pendentes; definir repositório e política de atualização."
    },
    {
      "nome": "conteudo",
      "tipo": "configuracao tipada versionada",
      "restricoes": "opcional; somente quando capturada e mantida pelo sistema; estrutura, origem, integridade e versao por tipo ainda indefinidas; ausente nao significa vazio; Classificação: configuração capturada pelo sistema somente se salva explicitamente. Origem, formato, armazenamento e recuperação pendentes; definir versionamento antes de depender do conteúdo."
    },
    {
      "nome": "compatibilidade",
      "tipo": "regras estruturadas",
      "restricoes": "opcional; alvo, modelo, firmware e algoritmo conhecidos; ausencia significa desconhecido, nao compatibilidade universal; Classificação: dado do cadastro de preset no sistema (compatibilidade); não é estado observado nem configuração aplicada na mesa. Persistência/revisão pendentes; definir repositório e política de atualização."
    }
  ],
  "referencias_entidades": [
    "modelo.referencia_preset_externo",
    "modelo.vinculo_pessoa_preset",
    "modelo.configuracao_salva_mesa"
  ],
  "operacoes": [
    {
      "nome": "avaliarCompatibilidade",
      "estado": "proposto_incompleto",
      "entrada": "destino e capacidades conhecidas",
      "saida": "compativel, incompativel ou desconhecido",
      "regras": "Avalia somente regras e capacidades conhecidas; nao consulta nem altera a mesa; criterios, erros e revisao dependem de contrato executavel."
    }
  ],
  "limitacoes": "Contrato proposto sem implementacao ou suporte fisico; conteudo e escopo efetivo requerem verificacao. Enumeracao extensivel nao afirma suporte por mesa. Identidade, versao, autorizacao, persistencia, sincronizacao e assinatura executavel pendentes."
}
```

Representa a configuração reutilizável identificada pelo sistema; o escopo identifica o tipo de recurso visado, não uma garantia de campos efetivamente carregados. Pode existir somente uma referência externa, sem cópia do conteúdo. Um preset pode ter zero ou mais referências externas; cada referência aponta para exatamente um preset. Uma pessoa pode ser associada por [vínculo próprio](../pessoas/vinculo-pessoa-preset.md).

## Evidências da Ui24R

O [manual oficial v1.0](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §§4.2.1, 5.1, 5.3–5.4 e 7.0 descreve presets de canal, DigiTech, EQ gráfico, dinâmica e efeitos; AFS2 tem gerenciador próprio em mídia USB. O manual usa “Dynamics presets” nas seções de gate e compressor.

As capturas fornecidas pelo usuário da demonstração web mostram gerenciadores intitulados [CHANNEL EQ PRESETS](../../../referencias/presets-demo-ui24r/eq.png), [GATE PRESETS](../../../referencias/presets-demo-ui24r/gate.png), [CHANNEL DYN PRESETS](../../../referencias/presets-demo-ui24r/compressor.png), [DIGITECH PRESETS](../../../referencias/presets-demo-ui24r/digitech.png) e [CHANNEL PRESETS](../../../referencias/presets-demo-ui24r/canal.png). Cada tela exibe abas Factory/User e controles Load, Save, Rename e Delete. A captura de [FX](../../../referencias/presets-demo-ui24r/fx.png) distingue envio de canal e parâmetros globais do efeito. A existência dos botões não comprova operações permitidas para cada banco.

A diferença de títulos é evidência de gerenciadores distintos na demonstração; não comprova bibliotecas fisicamente independentes nem que aplicar um preserve outros processamentos. Inclusão de ganho, HPF, LPF, de-esser, envios, patch, parâmetros de efeito ou demais campos requer observação antes/depois por recurso e firmware. O efeito global pode atingir vários canais. Essas evidências não demonstram protocolo, adapter ou comportamento em equipamento físico.

## Ciclo de vida e regras

Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

`id`, `nome` e `descricao` são cadastro próprio persistente; `escopo` e compatibilidade registrados são metadados próprios com fonte e revisão a definir. `conteudo`, se vier a ser guardado, é configuração explicitamente salva, não espelho automático do estado corrente. Não atribuir valores para conteúdo ausente. Referências externas e observação pertencem ao [contrato correspondente](referencia-preset-externo.md).

Preset não é automaticamente show, snapshot ou cue. [Configuração salva](configuracao-salva.md) é conceito amplo nativo; a relação formal de especialização ou composição ainda não foi decidida. Não criar registros duplicados automaticamente nem igualar identidade e ciclo de vida dos dois contratos. Autorização e coordenação ficam no executor e no caso de uso; o método proposto não envia comandos nem comprova aplicação. Regras para exclusão, revisões, cópias, versionamento, compatibilidade e conflitos dependem de especificação executável.
