---
nome: "Inventário de métodos de domínio"
resumo: "Relação dos contratos de domínio, métodos candidatos e objetos embutidos revisados."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["indice.md", "formato.md", "../../plano-de-execucao.md"]
---
## Situação atual

- Estado: Inventário documental dos contratos propostos; nenhum método é declarado implementado por esta lista.
- Integração: O contrato em cada entidade é fonte dos detalhes; este inventário é um retrato, não um catálogo executável de operações.
- Validação: Revisão documental e verificações estruturais; não comprova comportamento nem mesa física.

# Inventário de métodos de domínio

A lista cobre contratos `modelo.*` de entidade sob esta pasta. Os nomes são candidatos, sujeitos às restrições de cada contrato. Operações de composição referem-se a relações do proprietário; chamadas externas, autorização e persistência pertencem a outras responsabilidades. Um predicado simples pode servir como apoio ao domínio, sem ser apresentado como CRUD ou política de acesso.

Fontes para a mesa: o [manual local Ui24R v1.0](../../referencias/Manual.pdf), páginas do PDF 41–42 e 62, descreve as visões de envio AUX e a diferença entre o nível de cada contribuição e o fader geral. As páginas 51 e 55 distinguem EQ paramétrico e gráfico; 59 aborda dinâmica; 63 diferencia grupos de mute e de visualização; 65–68 descrevem efeitos e parâmetros por algoritmo. A consulta foi parcial, com aviso de dados comprimidos corrompidos na extração. Essas referências descrevem a Ui24R documentada, não demonstram capacidade universal, firmware em uso, adapter, valores exatos ou implementação. Métodos sem confirmação documental específica permanecem candidatos condicionados aos respectivos contratos.

| Contrato | Métodos candidatos ou destinação |
| --- | --- |
| [modelo.banda_equalizacao](mesa/processamentos/banda-equalizacao.md) | `configurarParametros` |
| [modelo.canal](mesa/canal.md) | `configurarGanho`, `configurarMute`, `configurarPanOuEquilibrio` |
| [modelo.canal_captura](voz/canal-captura.md) | Nenhum definido; justificativa e pendências no contrato. |
| [modelo.colecao_configuracoes_mesa](mesa/colecao-configuracoes.md) | `contemConfiguracao` |
| [modelo.compressor](mesa/processamentos/compressor.md) | `configurarParametros`, `ativar`, `desativar` |
| [modelo.conexao_portas](instalacao/conexao-portas.md) | `consultarOutraExtremidade`, `avaliarSentidoSinal` |
| [modelo.configuracao_salva_mesa](mesa/configuracao-salva.md) | `abrangeAlvo` |
| [modelo.de_esser](mesa/processamentos/de-esser.md) | `configurarParametros`, `ativar`, `desativar` |
| [modelo.entrada_audio_sistema](voz/entrada-audio.md) | `localizarCanal` |
| [modelo.entrada_digital](mesa/entrada-digital.md) | Nenhum definido; justificativa e pendências no contrato. |
| [modelo.envio](mesa/envio.md) | `configurarNivel`, `configurarMuteEnvio`, `configurarPrePosFader` |
| [modelo.equalizador_grafico](mesa/processamentos/equalizador-grafico.md) | `configurarBanda`, `ativar`, `desativar` |
| [modelo.equalizador_parametrico](mesa/processamentos/equalizador.md) | `configurarBanda`, `ativar`, `desativar`, `alterarModo` |
| [modelo.equipamento](equipamentos/equipamento.md) | `localizarPorta` |
| [modelo.equipamento_conector](equipamentos/equipamento-conector.md) | `consultarViasDaPorta` |
| [modelo.equipamento_entrada](equipamentos/equipamento-entrada.md) | `definirPortaPadrao` |
| [modelo.equipamento_mesa](mesa/equipamento-mesa.md) | Nenhum definido; justificativa e pendências no contrato. |
| [modelo.equipamento_saida](equipamentos/equipamento-saida.md) | `definirPortaPadrao` |
| [modelo.equipe](pessoas/equipe.md) | `papeisHabituaisDe` |
| [modelo.etapa_evento](eventos/etapa.md) | `participanteEstaAssociado` |
| [modelo.evento](eventos/evento.md) | `participanteEstaNaEscala`, `validarTransicaoDeEtapa` |
| [modelo.filtro_passa_altas](mesa/processamentos/passa-altas.md) | `configurarCorte`, `ativar`, `desativar` |
| [modelo.filtro_passa_baixas](mesa/processamentos/passa-baixas.md) | `configurarCorte`, `ativar`, `desativar` |
| [modelo.gate](mesa/processamentos/gate.md) | `configurarParametros`, `ativar`, `desativar` |
| [modelo.grupo_automix](mesa/grupos/grupo-automix.md) | `contemMembro`, `adicionarMembro`, `removerMembro`, `ativar`, `desativar`, `configurarPesoMembro` |
| [modelo.grupo_mute](mesa/grupos/grupo-mute.md) | `contemMembro`, `adicionarMembro`, `removerMembro`, `ativar`, `desativar` |
| [modelo.grupo_vca](mesa/grupos/grupo-vca.md) | `contemMembro`, `adicionarMembro`, `removerMembro`, `configurarNivel`, `configurarMute` |
| [modelo.grupo_visualizacao](mesa/grupos/grupo-view.md) | `contemMembro`, `adicionarMembro`, `removerMembro` |
| [modelo.origem_captura_voz](voz/origem-voz.md) | Nenhum definido; justificativa e pendências no contrato. |
| [modelo.origem_voz_microfone_mesa](voz/origem-microfone-mesa.md) | Nenhum definido; vínculo de microfone da mesa proposto, sem captura ou autorização. |
| [modelo.papel](pessoas/papel.md) | Nenhum definido; justificativa e pendências no contrato. |
| [modelo.participante_evento](eventos/participante-evento.md) | `possuiPapel` |
| [modelo.permissao](acesso/permissao.md) | `correspondeAOperacao` |
| [modelo.pessoa](pessoas/pessoa.md) | `possuiPapelHabitual`, `usaHabitualmenteEquipamento` |
| [modelo.preset](mesa/preset.md) | `avaliarCompatibilidade` |
| [modelo.referencia_preset_externo](mesa/referencia-preset-externo.md) | `avaliarIdentificacao` |
| [modelo.vinculo_pessoa_preset](pessoas/vinculo-pessoa-preset.md) | `correspondePessoaPreset` |
| [modelo.processador_efeito](mesa/processamentos/processador-efeito.md) | `configurarParametros`, `alterarTipo` |
| [modelo.regra_acesso](acesso/regra-acesso.md) | Nenhum definido; justificativa e pendências no contrato. |
| [modelo.roteamento_mesa](mesa/roteamento-mesa.md) | `correspondeExtremos` |
| [modelo.saida_digital](mesa/saida-digital.md) | `configurarFaderGeral`, `configurarEquilibrioGeral` |
| [modelo.subgrupo_audio](mesa/grupos/subgrupo.md) | `contemMembro`, `adicionarMembro`, `removerMembro`, `configurarNivel` |
| [modelo.uso_equipamento_evento](eventos/uso-equipamento-evento.md) | `equipamentoEstaAssociado` |
| [modelo.via_interna](instalacao/via-interna.md) | `consultarPortasRelacionadas`, `avaliarSentidoSinal` |
| [modelo.vinculo_estereo](mesa/vinculo-estereo.md) | `proporVinculo`, `proporAlteracoesParaMembros` |

## Estruturas embutidas

As estruturas a seguir não criam cadastro independente. Os comportamentos, se existirem, são exercidos no contexto do proprietário e descritos no respectivo contrato.

| Proprietário e campo embutido | Destinação |
| --- | --- |
| [modelo.conexao_portas · extremidadeA](instalacao/conexao-portas.md) | Descritor; percurso e sentido pertencem à conexão. |
| [modelo.conexao_portas · extremidadeB](instalacao/conexao-portas.md) | Descritor; percurso e sentido pertencem à conexão. |
| [modelo.equalizador_grafico · bandas](mesa/processamentos/equalizador-grafico.md) | Bandas de GEQ são configuradas pelo equalizador; identidade, quantidade e limites dependem da mesa. |
| [modelo.equipamento · portas](equipamentos/equipamento.md) | Sem método próprio adicional definido; localização no equipamento e compatibilidade pendente. |
| [modelo.equipe · integrantes](pessoas/equipe.md) | Relação contextual de equipe; identificação e regra de composição pendentes. |
| [modelo.grupo_automix · membros](mesa/grupos/grupo-automix.md) | Relação contextual do grupo; operações de composição e peso, quando suportados, pertencem ao grupo. |
| [modelo.permissao · campo](acesso/permissao.md) | Descritor de alvo de permissão; sem método próprio ou autorização independente. |

O levantamento cobre apenas os campos explicitamente estruturados como objetos embutidos nos contratos. Relações e possíveis estruturas ainda descritas em texto livre exigem especificação antes de serem tratadas como tipos adicionais. As especializações de equipamento mantêm o contrato comum de portas e não estabelecem identidade independente para elas.
