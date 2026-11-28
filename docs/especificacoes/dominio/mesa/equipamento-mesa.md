---
nome: "EquipamentoMesa"
resumo: "Contrato proposto da mesa, canais, mixagens, roteamento, vínculos e pesquisa de fabricantes."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../equipamentos/equipamento.md", "canal.md", "entrada-digital.md", "saida-digital.md", "envio.md", "vinculo-estereo.md", "roteamento-mesa.md", "../../../referencias/Manual.pdf"]
---
## Situação atual

- Estado: Modelo futuro proposto e incompleto; classe não implementada.
- Integração: Implementação proposta da interface [Equipamento](../equipamentos/equipamento.md), para representar a mesa.
- Validação: Manual e documentação pública dos fabricantes consultados; modelo não implementado nem validado na mesa física ou no firmware em uso.

# EquipamentoMesa

Representa a mesa na proposta e implementa a interface `Equipamento`. Também possui os dados comuns `nome`, `tipo` e `portas` definidos no contrato de Equipamento.

## Ciclo de vida e origem dos dados

Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

O cadastro e as associações da mesa, quando necessários ao sistema, são candidatos a persistência; requisitos por campo, identidade, repositório e schema ainda não foram definidos. As leituras operacionais de canais, envios, faders e processamento devem ser tratadas como estado observado em memória, com origem e atualidade, conforme a [arquitetura](../../../arquitetura.md#persistência-e-estado-operacional-da-mesa). Salvar uma configuração é operação distinta. As coleções e campos deste contrato não implicam persistência automática dos valores observados; sua classificação individual permanece pendente.

A autenticação administrativa é uma integração separada: não há evidência aqui de cookie persistente nem de que a credencial da área CONFIG seja usada pelo WebSocket. Segredos e eventual sessão seguem a política da arquitetura, pendente de contrato e validação por adapter; não armazenar valores de credencial neste documento ou nos campos do equipamento.

## Contrato estruturado do modelo futuro

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipamento_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/equipamento-mesa.md",
  "campos": [
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "campo comum de equipamento; obrigatoriedade pendente; Classificação: Dado descritivo do cadastro de equipamento; fonte entre cadastro e identificação da mesa ainda não decidida. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "tipo",
      "tipo": "texto ou tipo a definir",
      "restricoes": "campo comum de equipamento; representacao e obrigatoriedade pendentes; Classificação: Classificação do equipamento; catálogo e fonte de verdade ainda não definidos. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "ip",
      "tipo": "endereco IP",
      "restricoes": "representacao e obrigatoriedade pendentes; Classificação: Configuração de conexão do sistema ou endereço observado; origem e persistência pendentes. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "marca",
      "tipo": "texto",
      "restricoes": "obrigatoriedade pendente; Classificação: Dado cadastral/descritivo; fonte e política de atualização pendentes. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "adapter",
      "tipo": "referencia ou identificacao",
      "restricoes": "representacao e localizacao pendentes; Classificação: Referência de integração configurada no sistema; forma de seleção e persistência pendentes. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "comandosAdapter",
      "tipo": "associacao",
      "restricoes": "estrutura e localizacao pendentes; Classificação: Declaração de operações do adapter, não estado do equipamento; origem e formato pendentes. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "portas",
      "tipo": "lista de porta embutida",
      "restricoes": "entradas e saidas fisicas; consultas por sentido ainda a definir; Classificação: Relação/topologia de portas; definição pelo modelo ou leitura da mesa ainda pendente. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "entradasDigitais",
      "tipo": "colecao de referencias",
      "restricoes": "tipo e obrigatoriedade pendentes; Classificação: Relação de entradas lógicas; origem cadastral ou observada depende do adapter. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "saidasDigitais",
      "tipo": "colecao de referencias",
      "restricoes": "tipo e obrigatoriedade pendentes; Classificação: Relação de saídas lógicas; origem cadastral ou observada depende do adapter. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "mapeamentosEntrada",
      "tipo": "colecao de relacoes",
      "restricoes": "estrutura pendente; Classificação: Visão de roteamentos de entrada; não é cópia independente nem valor de processamento. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "mapeamentosSaida",
      "tipo": "colecao de relacoes",
      "restricoes": "estrutura pendente; Classificação: Visão de roteamentos de saída; não é cópia independente nem valor de processamento. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "canais",
      "tipo": "colecao de referencias",
      "restricoes": "canais pertencentes a mesa; identidade e persistencia pendentes; Classificação: Relação de canais do equipamento; identidade, origem e persistência ainda pendentes. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "envios",
      "tipo": "colecao de referencias",
      "restricoes": "relacoes canal e saida; regras em modelo.envio; Classificação: Relações de contribuição conforme modelo.envio; não duplicar valores dos envios. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "vinculosEstereo",
      "tipo": "colecao de referencias",
      "restricoes": "pares de canais ou saidas; efeito depende do equipamento; Classificação: Relações de pares conforme vínculo estéreo; efeito e fonte dependem da mesa. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "roteamentos",
      "tipo": "colecao de referencias",
      "restricoes": "pontos de origem e destino e vias; capacidade e compatibilidade dependem da mesa; Classificação: Relações de patch/topologia; podem refletir configuração nativa, mas leitura e salvamento dependem da mesa. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "gruposMute",
      "tipo": "colecao de referencias a modelo.grupo_mute",
      "restricoes": "quando conhecido e aplicavel; disponibilidade, quantidade e persistencia pendentes; Classificação: Relação de grupos nativos, se exposta; disponibilidade e recuperação dependem do adapter. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "gruposVisualizacao",
      "tipo": "colecao de referencias a modelo.grupo_visualizacao",
      "restricoes": "quando conhecido e aplicavel; disponibilidade, quantidade e persistencia pendentes; Classificação: Relação de grupos nativos, se exposta; disponibilidade e recuperação dependem do adapter. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "gruposVca",
      "tipo": "colecao de referencias a modelo.grupo_vca",
      "restricoes": "quando conhecido e aplicavel; disponibilidade, quantidade e persistencia pendentes; Classificação: Relação de grupos nativos, se exposta; disponibilidade e recuperação dependem do adapter. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "subgrupos",
      "tipo": "colecao de referencias a modelo.subgrupo_audio",
      "restricoes": "quando conhecido e aplicavel; disponibilidade, quantidade e persistencia pendentes; Classificação: Relação de grupos nativos, se exposta; disponibilidade e recuperação dependem do adapter. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "gruposAutomix",
      "tipo": "colecao de referencias a modelo.grupo_automix",
      "restricoes": "quando conhecido e aplicavel; disponibilidade, quantidade e persistencia pendentes; Classificação: Relação de grupos nativos, se exposta; disponibilidade e recuperação dependem do adapter. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    },
    {
      "nome": "capacidades",
      "tipo": "colecao de referencias a modelo.capacidade_mesa",
      "restricoes": "quando conhecido e aplicavel; disponibilidade, quantidade e persistencia pendentes; Classificação: Metadado de capacidade por mesa/adapter, não estado de controle; fonte e forma de atualização pendentes. Persistência/recuperação: definir no contrato de equipamento antes de implementar, pois a fonte indefinida impede sincronização confiável."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento",
    "modelo.canal",
    "modelo.entrada_digital",
    "modelo.saida_digital",
    "modelo.envio",
    "modelo.vinculo_estereo",
    "modelo.roteamento_mesa",
    "modelo.grupo_mute",
    "modelo.grupo_visualizacao",
    "modelo.grupo_vca",
    "modelo.subgrupo_audio",
    "modelo.grupo_automix",
    "modelo.capacidade_mesa"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Sem classe implementada; o contrato nao define os roteamentos ou comandos do adapter. Nenhum metodo proprio nao CRUD foi sustentado para EquipamentoMesa nesta revisao; localizar canal por identificador e consulta de colecao, nao comportamento proprio da entidade."
}
```

## Campos e relações propostos

| Campo ou relação | Tipo conceitual | Descrição |
| --- | --- | --- |
| `nome` | Texto | Campo comum: nome do equipamento. |
| `tipo` | Texto ou tipo a definir | Campo comum: tipo do equipamento. |
| `ip` | Endereço IP, representação a definir | Endereço para comunicação, quando aplicável. |
| `marca` | Texto | Marca da mesa. |
| `adapter` | Referência ou identificação, a definir | Adapter usado para comunicação com a mesa. |
| `comandosAdapter` | Associação de comandos, estrutura a definir | Relação entre comandos do sistema e do adapter; sua localização e mecanismo ainda não foram decididos. |
| `portas` | Lista de objetos embutidos | Portas físicas da mesa; consultas separadas por função de áudio ainda serão definidas. |
| `entradasDigitais` | Coleção de referências, tipo a definir | Entradas digitais da mesa. |
| `saidasDigitais` | Coleção de referências, tipo a definir | Saídas digitais da mesa. |
| `mapeamentosEntrada` | Relações, estrutura a definir | Vínculos entre entradas físicas e digitais. |
| `mapeamentosSaida` | Relações, estrutura a definir | Vínculos entre saídas digitais e físicas. |
| `canais` | Coleção de referências | Canais pertencentes à mesa. |
| `envios` | Coleção de referências | Contribuições de canais para saídas ou mixagens. |
| `vinculosEstereo` | Coleção de referências | Pares vinculados de canais ou de saídas, conforme recursos da mesa. |
| `roteamentos` | Coleção de referências | Relações entre pontos de sinal; abrangem os mapeamentos de entrada e saída. |
| `gruposMute` | Coleção de referências | Grupos de mute conhecidos da mesa. |
| `gruposVisualizacao` | Coleção de referências | Views ou grupos de visualização conhecidos. |
| `gruposVca` | Coleção de referências | Grupos de controle de nível VCA/DCA. |
| `subgrupos` | Coleção de referências | Subgrupos que transportam áudio. |
| `gruposAutomix` | Coleção de referências | Grupos de automix conhecidos. |
| `capacidades` | Coleção de referências | Suporte por recurso e operação, quando conhecido. |

Os nomes são propostos; obrigatoriedade, identificador, modelo, regras e persistência ainda precisam ser definidos. As coleções de portas podem ser visões de uma relação comum; isso ainda não foi decidido. Consultar um canal por identificador é uma consulta de coleção, não um método de domínio próprio da mesa.

A mesa pode ter várias conexões. Não se presume uma única porta padrão. A descrição acima não comprova suporte a recursos ou comandos de qualquer mesa específica.

## Estrutura do modelo de áudio

Os contratos abaixo são decisões de organização do modelo proposto, não dados comprovadamente existentes no SQLite. `mapeamentosEntrada` e `mapeamentosSaida` são **visões de `roteamentos`**, não cópias de estado. A forma de persistir as coleções e os identificadores será definida na implementação.

- [Canal](canal.md): controles, processamentos e associação a entrada digital. A disponibilidade é específica do canal e da mesa.
- [Entrada digital](entrada-digital.md): entrada lógica, distinta da porta e do canal; sua origem é indicada por roteamento.
- [Saída digital](saida-digital.md): mixagem ou saída lógica, com fader geral quando o equipamento o oferece. Pode ser encaminhada a uma ou mais vias ou portas, conforme capacidade.
- [Envio](envio.md): relação de contribuição de canal para mixagem; guarda o fader individual. As visões por canal e por saída consultam o mesmo estado. O fader geral da saída é outro controle.
- [Vínculo estéreo](vinculo-estereo.md): referência aos dois membros e aos parâmetros que a mesa realmente vincula; não funde as entidades.
- [Roteamento](roteamento-mesa.md): origem, destino, via e ponto de captação quando aplicáveis; suporta portas físicas, fontes digitais, mixagens e USB multicanal. O modelo não implica que todos os caminhos sejam configuráveis em toda mesa.

O domínio oferece operações tipadas e o adapter traduz capacidades e comandos para cada mesa. Catálogo de controles, ordem dos processamentos, faixas, pares válidos, pontos de captação e meios de leitura dependem do modelo e firmware. O estado efetivo deve ser observado na mesa quando a integração permitir; cadastro, comando enviado e aplicação confirmada são coisas diferentes. A API do adapter, estratégia de sincronização e os contratos transacionais ainda não estão definidos.

## Pesquisa e decisões para a Ui24R

O [manual oficial Ui24R v1.0](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) nas seções 2.3, 4.2.1, 4.3, 4.6, 5.6 e 9.0.2 fundamenta a distinção entre caminho de canal, envios AUX, fader geral e patching. O [manual local](../../../referencias/Manual.pdf) foi extraído e seu diagrama da seção 2.3, página 16, foi conferido visualmente; a equivalência integral com a versão online não foi confirmada. Na documentação do fabricante, a opção PRE do AUX distingue pré e pós-fader; o fluxo do processamento é uma questão separada. O link estéreo é documentado para pares ímpar/par, e o comportamento em cada parâmetro precisa ser conferido; não há base aqui para afirmar que nome, cor e patch físico sempre acompanham o par. A função de [vincular nível AUX/MTX ao master](https://www.soundcraft.com/en/product_documents/user_guide_addendum_v1-07xx_french-pdf) é distinta de link estéreo.

**Correção sobre a USB DAW:** minha resposta anterior afirmou que os sinais individuais enviados para USB usam o fader do master. Isso não está sustentado pela documentação. O manual, seção 9.0.2, descreve canais USB 1–2 como master L/R, 3–10 como AUX 1–8 e 11–32 como canais de entrada a partir do canal 1. A [HARMAN, em sua orientação de gravação](https://help.harmanpro.com/ui-video-manual-series/how-to-set-up-the-ui24r-for-first-recording-with-a-daw-reaper-edition), informa que o sinal de entrada gravado via USB vem do estágio de ganho antes da dinâmica e dos efeitos, e que EQ e compressor não estão presentes. O diagrama local mostra uma ramificação para multitrack USB após o delay de entrada e antes de HPF, EQ, dinâmica e fader. Essas fontes não comprovam todos os detalhes de cada via, firmware ou alteração por patching. A influência do fader de canal e do master nas vias individuais e o mapeamento efetivo precisam de teste controlado na mesa/DAW; não codificar a regra anterior como fato. Vias master/AUX e gravação de entradas são sinais distintos.

Os exemplos e quantidades do manual são específicos da versão documentada; o firmware e a configuração da mesa em uso não foram verificados nesta pesquisa. As imagens fornecidas pelo usuário mostram dez abas AUX; o manual v1.0 descreve oito buses AUX. Essa diferença não deve ser resolvida por suposição: verificar modelo, versão, configuração e capacidades reais antes de fixar quantidade ou roteamento.

## Comparação com outras mesas e limites

Na [Yamaha DM3](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/6296270603.html), o ponto pré pode ser configurado antes do EQ ou antes do fader; a [Allen & Heath SQ](https://support.allen-heath.com/hc/en-gb/articles/4402940155793-SQ-Understanding-SQ-USB-recording-and-playback) documenta opções diferentes de roteamento e captação USB. Logo, o contrato genérico não fixa pré-fader como ausência de processamento nem impõe um único caminho USB. A proposta não confirma suporte do adapter atual a EQ, dinâmica, links, patch ou USB. Não houve chamada à mesa nem teste de áudio nesta revisão.


## Agrupamento, visualização e automação

A pesquisa de [recursos de agrupamento e automação](recursos-agrupamento.md) distingue mute groups, ações globais, views, VCA, subgrupos, matriz, MoreMe, Automix e medidores. São recursos potenciais dependentes de equipamento e firmware. Contratos propostos: [mute](grupos/grupo-mute.md), [visualização](grupos/grupo-view.md), [VCA](grupos/grupo-vca.md), [subgrupo](grupos/subgrupo.md), [automix](grupos/grupo-automix.md) e [capacidade por operação](../../integracoes/capacidade-mesa.md). Eles não comprovam suporte do adapter nem validação física; ações globais, matriz e MoreMe ainda precisam de contratos específicos.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Capacidades e comportamento precisam de evidência específica por mesa e adapter.
