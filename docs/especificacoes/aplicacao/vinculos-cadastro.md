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
| `equipamento-entrada-mesa` | `fontesNoMixer` | Entrada na mesa; Equipamentos ligados à mesa | formulario; leitura |
| `pessoa-entrada-computador` | `cadastros.vinculosEntradaComputador` | Entrada de áudio do computador; Pessoas nesta entrada | formulario; leitura |
| `equipamento-equipamento` | `conexoesPortas` | Conexões entre portas, nos dois lados | formulario; formulario |

Todo campo do cadastro que guarda ID de outro cadastro está em uma relação ou em `EXCECOES_RELACAO`, com o motivo. A verificação é um teste sobre um documento de referência que preenche esses campos; um campo novo em um registro precisa entrar também nesse documento.

## Consultas de ficha

`pessoa_vinculos_consultar`, `equipamento_vinculos_consultar`, `evento_vinculos_consultar`, `papel_vinculos_consultar` e `equipe_vinculos_consultar`, na CLI como `<tipo> vinculos --id ID`, e no terminal. Só o terminal local. Registro desconhecido: `nao_encontrado`. Sem gravação.

Resposta comum: `estado: "lido"`, `id`, `nome`, `ativo` (pessoa e equipamento), `tipo` (equipamento), as coleções abaixo e `secoes`.

| Ficha | Coleções |
| --- | --- |
| pessoa | `papeis[{id,nome}]`, `equipamentos[{id,nome,tipo,ativo}]`, `equipes[{id,nome,papeis[{id,nome}]}]`, `eventos[{id,nome,atual,papeis[{id,nome}]}]` |
| equipamento | `pessoas[{id,nome,ativa}]`, `eventos[{id,nome,atual,usos[{uso,pessoa,nome,canal}]}]` |
| evento | `atual`, `revisao`, `participantes[{pessoa,nome,ativa,papeis[{id,nome}],retornoDigital,equipamentos[{id,nome,canal}]}]`, `usos[{uso,equipamento,nome,pessoa,nomePessoa,canal}]`, `etapas[{id,nome,acesso,atual,padrao}]` |
| papel | `pessoas[{id,nome,ativa}]`, `eventos[{id,nome,atual,pessoas[{id,nome}]}]` |
| equipe | `pessoas[{id,nome,ativa,papeis[{id,nome}]}]` |

`pessoa`, `nome`, `nomePessoa`, `canal` e `retornoDigital` ausentes ficam fora do objeto. `padrao` marca a Passagem de som, presente em todo evento.

`secoes` é a mesma informação em forma genérica, uma por lado de relação do tipo consultado, na ordem da tabela, inclusive vazia: `{relacao, chave, rotulo, registro, edicao, operacao?, itens[{id,nome,tipo?,ativo?,atual?,atributos[{rotulo,valor}]}]}`. `registro` é o tipo do outro lado (`pessoa`, `equipamento`, `evento`, `papel`, `equipe` ou `entrada_computador`, que não tem ficha); `atributos` já vem em texto. Uma relação nova na tabela aparece em `secoes` das duas fichas sem código por relação.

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
- **Tudo ou nada, uma gravação.** Um ID inexistente, inativo ou protegido recusa o lote, com o `id` na recusa, sem alterar o arquivo. Vincular exige os dois registros ativos; desvincular exige só que existam.
- Repetir não duplica: o que já está como pedido é ignorado; sem mudança, `inalterado`, sem gravar.
- Resposta: `{estado: "vinculado"|"inalterado", adicionados, removidos}` mais o registro de partida na chave do seu tipo (`pessoa`, `equipamento`, `evento`, `papel` ou `equipe`); `evento_definir_papeis` devolve `evento`.
- Recusa: `{estado: "recusado", motivo, id}`; `alteracao_invalida` vem sem `id`.
- O papel `administrador` não entra em lote (`privilegio_protegido`). O último administrador do evento e a saída dos usos do participante removido seguem as regras atuais.
- `evento_vincular_pessoas` e `pessoa_vincular_eventos` aceitam `papel-habitual`: quem tem exatamente um papel habitual, diferente de `administrador`, entra com ele; os demais entram sem papel. A resposta traz `papeis[{id,papeis}]` dos adicionados.
- `evento_definir_papeis` substitui os papéis do participante; sem `papeis`, ficam só os protegidos. O `administrador` já atribuído é preservado e não pode ser dado por aqui.
- As operações unitárias continuam com os mesmos IDs, estados e mensagens, sobre as mesmas portas. `pessoa_associar_equipamento` e `pessoa_associar_papel` passam a recusar pessoa inativa, como os lotes.
- Fora da voz e do adapter SQLite.

## Identificador derivado do nome

`id` é opcional em `evento_criar`, `pessoa_cadastrar`, `equipamento_cadastrar`, `equipe_criar` e `papel_cadastrar`. Sem ele, vale a derivação da voz: nome sem acentos, em minúsculas, com hífens. Nome sem letra nem número é `nome_invalido`; ID já usado é `id_duplicado`, sem sufixo. `codigo` ausente segue o `id`. `evento_etapa_criar` entra com a frente das etapas.
