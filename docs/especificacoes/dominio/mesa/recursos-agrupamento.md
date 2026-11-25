---
nome: "Recursos de agrupamento e automação da mesa"
resumo: "Pesquisa documental sobre mute, visualização, VCA, subgrupos, matriz, MoreMe e Automix."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["equipamento-mesa.md", "canal.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf", "https://harman.helpjuice.com/en_US/ui-video-manual-series/using-the-automix-feature-with-the-ui24r", "https://support.allen-heath.com/hc/en-gb/articles/4402945922833-SQ-Working-with-DCA-and-Mute-Groups"]
---
## Situação atual

- Estado: Pesquisa documental e inventário; contratos propostos para alguns grupos, sem implementação ou comportamento operacional validado.
- Integração: Relacionado a [EquipamentoMesa](equipamento-mesa.md); funções, quantidades e comandos dependem da mesa, firmware e adapter.
- Validação: Fontes oficiais consultadas em 2026-11-24; sem conexão à mesa, confirmação do firmware, teste físico ou inspeção de suporte no adapter.

# Recursos de agrupamento e automação da mesa

Esta pesquisa registra funções distintas para orientar os próximos contratos. O termo **grupo** não implica a mesma estrutura, roteamento de áudio ou efeito em todas as funções. Ainda não se decidiu quais estruturas serão entidades próprias ou objetos embutidos.

## Soundcraft Ui24R

| Função | Comportamento descrito | Limites da evidência |
| --- | --- | --- |
| Mute group | Agrupa canais silenciáveis para mutá-los juntos. O manual v1 descreve seis grupos e atribuição de membros. | Prioridade e interação com mutes individuais, grupos sobrepostos e restauração de estados exigem especificação e teste. |
| Mute All / Mute FX / Clear Solo | Ações globais disponíveis na interface: silenciar todos os canais, silenciar efeitos e limpar solos, respectivamente. | O conjunto exato de alvos, exclusões e efeitos de desfazer dependem de versão/configuração; não equiparar a um grupo cadastrado sem evidência. |
| View group | Conjunto de canais apresentado rapidamente na interface; pode incluir, por exemplo, vocais e um master AUX. O manual v1 descreve seis grupos. | Não é evidência de alteração do processamento ou roteamento de áudio. Aplicabilidade e estado por dispositivo/usuário precisam de confirmação. |
| VCA | Controle mestre de canais atribuídos: desloca os níveis dos membros em relação aos níveis individuais; seu mute silencia os membros. | Não substituir por um barramento de soma. Interações, limites e tipos de membros dependem da mesa. |
| Subgrupo | Reúne áudio dos canais atribuídos em um canal de subgrupo com controle e edição próprios. | O roteamento, membros elegíveis e recursos variam conforme modelo/versão. É diferente de VCA e view. |
| Matriz | Combina contribuições de barramentos e as encaminha a saídas, com controle de nível. | A topologia e os pontos de captação permitidos dependem da mesa. |
| MoreMe | Permite selecionar canais próprios, como voz e instrumento, e ajustar seu equilíbrio com os demais usando controle simplificado. | O escopo real de cada controle e associação a mix, usuário e dispositivo precisa ser detalhado antes do contrato. |
| Automix | Ajusta automaticamente níveis relativos de microfones selecionados conforme seus pesos; a HARMAN o descreve para fala/painel. Na Ui24R documentada são dois grupos com até oito canais, peso por canal e tempo global de resposta. | A imagem mostra a página e seletores A/B; não prova quais canais estão atribuídos ou o estado efetivo da mesa. Parâmetros, restrições de membros e ação de reset/desativação requerem versão e confirmação. |
| Meters | Apresenta medidores e indicadores de estados dos canais. | São observações de estado, não cadastro de um grupo nem comprovação de valores atualizados no adapter. |

Fontes: [manual Ui24R v1.0, seções 4.2.2–4.2.4, 4.5, 6.1 e 6.2](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf); [guia oficial HARMAN do Automix, introduzido no firmware v2](https://harman.helpjuice.com/en_US/ui-video-manual-series/using-the-automix-feature-with-the-ui24r). Os números descrevem versões documentadas, não uma constante universal ou confirmação do firmware em uso.

## Comparação com outras mesas

- A [Allen & Heath SQ](https://support.allen-heath.com/hc/en-gb/articles/4402945922833-SQ-Working-with-DCA-and-Mute-Groups) possui mute groups e DCA: o DCA controla níveis sem somar áudio e pode mutar seus membros. Também dispõe de [automix de microfones](https://support.allen-heath.com/hc/en-gb/articles/45947145797265-SQ-Automatic-Microphone-Mixer-AMM), com capacidades diferentes das da Ui24R.
- A [Yamaha DM3](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/6296265739.html) documenta banco de faders personalizável para organização da interface e comandos de [mute group](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/6651596939.html). Um banco personalizado é semelhante na finalidade de visualização, mas não se presume idêntico ao View Group da Ui24R.

## Consequências para o modelo

A proposta deve distinguir coleções de seleção visual, grupos de controle de mute e de nível, barramentos que transportam áudio e automix de microfones. Capacidade, número de grupos, membros elegíveis, controles e operações devem ser específicos de cada mesa e firmware, expostos por adapter quando implementado. Não representar Mute All, View, VCA, subgrupo e Automix como um único tipo indiferenciado.

Há contratos propostos de [mute](grupos/grupo-mute.md), [view](grupos/grupo-view.md), [VCA](grupos/grupo-vca.md), [subgrupo](grupos/subgrupo.md) e [automix](grupos/grupo-automix.md); não são contratos executáveis. Permanecem pendentes contratos tipados para os demais recursos e detalhes dos vínculos, identificação e revisão dos membros, efeitos de grupos sobrepostos e dos comandos globais, estado anterior e confirmação observada. Alterações que afetem vários canais exigirão autorização, validação e confirmação aplicáveis, sem presumir resultado atômico. Não houve teste de função, leitura de estado nem alteração de mesa. O inventário não comprova que o adapter atual ofereça suporte a essas operações.


## MoreMe e acesso — pesquisa adicional

O [manual Ui24R v1.0, seção 6.2](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) descreve a seleção dos canais próprios com ASSIGN ME e de uma saída AUX com ASSIGN ME OUT; portanto a função envolve canais e uma mixagem/saída, não apenas um canal isolado. O [guia oficial HARMAN de controle de acesso](https://help.harmanpro.com/how-to-enable-access-control-protection-on-ui-series-mixers?kb_language=en_US) descreve permissões de cliente e escolha local de AUX, com escolha local guardada em cookies do navegador. Isso não demonstra identidade pessoal por conexão WebSocket nem autoriza presumir isolamento de usuários no nosso adapter. Suporte, escopo efetivo de MoreMe, segurança e identidade dependem de validação específica.
