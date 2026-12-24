---
nome: "Vínculos entre cadastros nos dois sentidos"
resumo: "Contrato da tabela de relações, das operações de vínculo, das consultas de ficha e do identificador derivado do nome."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["casos-uso-pessoas-eventos.md", "../dominio/instalacao/conexao-portas.md", "../dominio/instalacao/vinculo-entrada.md", "../dominio/voz/vinculo-entrada-computador.md", "executor-operacoes.md"]
---
## Situação atual

- Entregas: CADASTRO-VINCULOS

# Vínculos entre cadastros nos dois sentidos

Decisão do usuário em 24/12/2026: cada vínculo é lido e gravado pelos dois lados. Cada relação tem **um dono** no cadastro; os dois sentidos gravam no mesmo lugar, pela mesma regra, sem duplicar no arquivo.

## Tabela de relações

A [tabela do domínio](../../../src/dominio/instalacao/relacoes-cadastro.js) declara, por relação, o dono, os campos que guardam IDs, os dois lados (tipo, chave da seção, rótulo, modo de edição e operação) e os atributos do vínculo. Modos: `seletor` (lista de marcar), `formulario` e `leitura`. Ela não decide permissão nem regra de negócio.

| Relação | Dono | Rótulos dos lados | Edição |
| --- | --- | --- | --- |
| `pessoa-evento` | `evento.participantes` | Eventos de que participa; Pessoas | seletor; seletor |
| `pessoa-equipamento` | `pessoa.equipamentos` | Equipamentos que pode usar; Pessoas que podem usar | seletor; seletor |
| `pessoa-papel` | `pessoa.papeis` | Papéis habituais; Pessoas com este papel habitual | seletor; seletor |
| `pessoa-equipe` | `equipe.integrantes` | Equipes; Integrantes | seletor; seletor |
| `equipamento-evento` | `evento.usosEquipamento` | Eventos em que é usado; Equipamentos em uso | leitura; formulario |
| `papel-evento` | `evento.participantes[].papeis` | Quem exerce em cada evento; Papéis no evento | leitura; formulario |
| `papel-etapa` | `evento.etapas[].perfis` | Perfis por etapa; Perfis das etapas | leitura; formulario |
| `perfil-etapa` | `evento.etapas[].perfis` | Papéis por etapa; Papéis das etapas | leitura; formulario |
| `pessoa-etapa` | `evento.etapas[].perfis` | Perfis próprios por etapa; Perfis próprios das pessoas | leitura; formulario |
| `mesa-etapa` | `evento.etapas[].configuracoes` | Configurações por etapa; Configurações das etapas | leitura; formulario |
| `equipamento-entrada-mesa` | `fontesNoMixer` | Entrada na mesa; Equipamentos ligados à mesa | formulario; leitura |
| `equipamento-retorno-mesa` | `retornosNoMixer` | Retorno na mesa; Retornos alimentados pela mesa | formulario; leitura |
| `pessoa-entrada-computador` | `cadastros.vinculosEntradaComputador` | Entrada de áudio do computador; Pessoas nesta entrada | formulario; leitura |
| `equipamento-equipamento` | `conexoesPortas` | Conexões entre portas, nos dois lados | formulario; formulario |

Todo campo do cadastro que guarda ID de outro cadastro está em uma relação ou em `EXCECOES_RELACAO`, com o motivo. O teste exige que cada campo lido pela validação do documento de referência esteja preenchido ou conste na lista de ausências com o motivo pelo qual não guarda um ID de outro cadastro. A lista deve corresponder exatamente às ausências observadas. Toda lista do documento tem item em pelo menos um registro. Para os IDs de outros cadastros presentes no documento, o teste confere a declaração da relação nos dois sentidos ou a exceção. Um campo que a validação não lê fica fora do alcance da verificação de ausências.

## Referência, embutida e identidade

Cada relação é `referencia` (link para um cadastro que existe sozinho) ou `embutida` (só existe dentro do pai, o lado com `dono`). São embutidas `pessoa-evento` (participante, no evento), `pessoa-equipe` (integrante, na equipe) e `equipamento-evento` (uso, no evento). As coleções que só existem no pai e não ligam dois cadastros ficam em `EMBUTIDAS`: etapas e datas do evento, portas do equipamento e conexão de rede da mesa (única).

As quatro referências da etapa ligam o cadastro ao evento. A coluna `etapa` traz o nome da etapa. Em `papel-etapa` e `pessoa-etapa`, a outra coluna é o perfil. Em `perfil-etapa`, é o papel ou a pessoa. As três seções do evento usam `evento_etapa_definir_perfil` sobre a mesma indicação. Em `mesa-etapa`, as colunas seguintes são posição, tipo, show e nome. A seção do evento usa `evento_etapa_vincular_configuracao`.

O nome do link sai dos campos de identidade, declarados em `IDENTIDADE`: `nome` para pessoa, papel, equipe, evento e etapa; `nome` para equipamento, com `cor` e `modelo` quando há homônimo; número e nome da fonte para canal. O ID só entra quando a identidade não distingue. Um link é `{id, rotulo, ativo}`, o mesmo em seletor, campo de referência e tabela.

## Consultas de ficha

`pessoa_vinculos_consultar`, `equipamento_vinculos_consultar`, `evento_vinculos_consultar`, `papel_vinculos_consultar` e `equipe_vinculos_consultar`, na CLI como `<tipo> vinculos --id ID`, e no terminal. Só o terminal local. Registro desconhecido: `nao_encontrado`. Sem gravação.

Resposta comum: `estado: "lido"`, `id`, `rotulo`, `nome`, `ativo`, `tipo` (equipamento), as coleções abaixo e `secoes`. Abaixo, `link` é `{id,rotulo,ativo}`.

| Ficha | Coleções |
| --- | --- |
| pessoa | `papeis[link]`, `equipamentos[link+tipo]`, `equipes[link+{papeis[link]}]`, `eventos[link+{atual,papeis[link]}]`, `perfisProprios[{evento: link,etapa,perfil: link}]` |
| equipamento | `pessoas[link]`, `eventos[link+{atual,usos[{uso,pessoa: link,canal}]}]` |
| evento | `atual`, `revisao`, `participantes[{pessoa: link,papeis[link],retornoDigital,equipamentos[link+{canal}]}]`, `usos[{uso,equipamento: link,pessoa: link,canal}]`, `etapas[link+{nome,atual,padrao,perfis,configuracoes}]` |
| papel | `pessoas[link]`, `eventos[link+{atual,pessoas[link]}]` |
| equipe | `pessoas[link+{papeis[link]}]` |

`pessoa`, `canal` e `retornoDigital` ausentes ficam fora do objeto. `padrao` marca a Passagem de som, presente em todo evento.

Cada etapa da ficha do evento traz as duas listas com links de [evento_etapa_consultar](../dominio/eventos/etapa.md#perfil-por-etapa). Na ficha do papel, `perfisPorEtapa` traz `{ evento: link, etapa, perfil: link }` e `papeisPorEtapa` traz `{ evento: link, etapa, papel: link }` ou, no perfil próprio, `{ evento: link, etapa, pessoa: link }`. Na ficha de equipamento, `configuracoesPorEtapa` traz `{ evento: link, etapa, posicao, tipo, show, nome }`. Nessas listas, `etapa` é o nome e cada linha corresponde a um vínculo.

`secoes` é a mesma informação em forma genérica, inclusive vazia: primeiro um item por lado de relação do tipo consultado, na ordem da tabela, depois as coleções embutidas do registro.

`{relacao, chave, rotulo, registro, tipo, multipla, dono, edicao, operacao?, colunas[{chave,rotulo,referencia?}], itens[{id,rotulo,ativo,tipo?,atual?,linha?,atributos[{chave,rotulo,valor,links?}]}]}`

- `registro`: tipo do outro lado. `entrada_computador` e os itens das coleções de `EMBUTIDAS` não têm ficha.
- `tipo`: `referencia` ou `embutida`; numa embutida, `dono: true` é a tabela do pai e `dono: false` mostra o pai.
- `edicao`: `seletor`, `formulario` ou `leitura`.
- `atributos`: uma célula por coluna preenchida, com `valor` em texto e, em coluna de referência, `links`.
- `linha`: identifica o uso quando o mesmo equipamento aparece em mais de um.

Uma relação nova na tabela aparece em `secoes` das duas fichas sem código por relação.

## Operações de vínculo

| Operação | CLI | Partida e outro lado |
| --- | --- | --- |
| `evento_vincular_pessoas` | `evento vincular-pessoas` | evento e pessoas |
| `pessoa_vincular_eventos` | `pessoa vincular-eventos` | pessoa e eventos |
| `evento_definir_papeis` | `evento definir-papeis --evento ID --pessoa ID [--papeis A,B]` | papéis de um participante |
| `pessoa_vincular_equipamentos` | `pessoa vincular-equipamentos` | pessoa e equipamentos |
| `equipamento_vincular_pessoas` | `equipamento vincular-pessoas` | equipamento e pessoas |
| `pessoa_vincular_papeis` | `pessoa vincular-papeis` | pessoa e papéis habituais |
| `papel_vincular_pessoas` | `papel vincular-pessoas` | papel e pessoas |
| `equipe_vincular_pessoas` | `equipe vincular-pessoas` | equipe e pessoas |
| `pessoa_vincular_equipes` | `pessoa vincular-equipes` | pessoa e equipes |

- Parâmetros: `id` (o registro de partida), `adicionar` e `remover` (listas de IDs do outro lado, ao menos uma). O mesmo ID nas duas é `alteracao_invalida`.
- **Tudo ou nada, uma gravação.** Um ID inexistente, inativo ou sem permissão recusa o lote, com o `id` na recusa, sem alterar o arquivo. Vincular exige os dois registros ativos, conferidos antes de olhar se o vínculo já existe: repetir o vínculo de um inativo também é recusado. Desvincular exige só que existam.
- Repetir não duplica: o que já está como pedido é ignorado; sem mudança, `inalterado`, sem gravar.
- Resposta: `{estado: "vinculado"|"inalterado", adicionados, removidos}` mais o registro de partida na chave do seu tipo (`pessoa`, `equipamento`, `evento`, `papel` ou `equipe`); `evento_definir_papeis` devolve `evento`.
- Recusa: `{estado: "recusado", motivo, id}`; `alteracao_invalida` vem sem `id`.
- Dar ou retirar o papel `administrador` em lote exige a permissão `atribuir_perfil_administrador` (`acesso_negado`). O último administrador do evento e a saída dos usos do participante removido seguem as regras atuais.
- `evento_vincular_pessoas` e `pessoa_vincular_eventos` aceitam `papel-habitual`: quem tem exatamente um papel habitual entra com ele (o de `administrador` exige a permissão própria); os demais entram sem papel. A resposta traz `papeis[{id,papeis}]` dos adicionados.
- `evento_definir_papeis` substitui os papéis do participante; sem `papeis`, ficam nenhum. Dar ou retirar o `administrador` por aqui exige a permissão própria. No seletor da TUI, o administrador já atribuído aparece protegido e segue marcado na lista enviada.
- As operações unitárias continuam com os mesmos IDs, estados e mensagens, sobre as mesmas portas. `pessoa_associar_equipamento` e `pessoa_associar_papel` passam a recusar pessoa inativa, como os lotes.
- Fora da voz e do adapter SQLite.

## Identificador derivado do nome

`id` é opcional em `evento_criar`, `pessoa_cadastrar`, `equipamento_cadastrar`, `equipe_criar` e `papel_cadastrar`. Sem ele, vale a derivação da voz: nome sem acentos, em minúsculas, com hífens. Nome sem letra nem número é `nome_invalido`; ID já usado é `id_duplicado`, sem sufixo. Com `--id`, nada muda. Em `equipe_criar` e `papel_cadastrar`, `codigo` também é opcional e segue o `id`. Em `evento_etapa_criar`, o mesmo cálculo verifica a existência só no evento indicado, inclusive a Passagem de som.
