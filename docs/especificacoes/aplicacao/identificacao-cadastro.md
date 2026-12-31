---
nome: "Identificação de pessoas e equipamentos"
resumo: "Apelidos, avisos de ambiguidade ao salvar e regra local que liga as palavras de um pedido a uma pessoa ou equipamento."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["../dominio/pessoas/pessoa.md", "../dominio/equipamentos/equipamento.md", "../dominio/equipamentos/conjunto-equipamentos.md", "../harness-interpretacao.md", "../dominio/acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: CADASTRO-APELIDOS-CONJUNTOS

# Identificação de pessoas e equipamentos

Contrato a implementar. Até lá, os candidatos seguem o [contexto local do cadastro](../harness-interpretacao.md#contexto-local-do-cadastro): só `nome` e `id`, com ambiguidade por palavras em comum.

O objetivo é que o cadastro resolva localmente o que puder, e que a dúvida só apareça quando duas opções couberem de fato no que foi dito.

## Fora de escopo

- Papel dito no lugar da pessoa ("o pastor"), quem fala ("estou usando"), divisão da frase em partes e par de pessoa e equipamento na mesma parte: entrega VOZ-COMANDO-LONGO. Sem a conferência do par, este contrato evita dúvidas falsas, mas não detecta uma troca entre partes da frase.
- Criar ou remover apelido por voz: o texto viria da transcrição e passaria a identificar pessoas.
- Montagem por local e adapter SQLite, que responde `armazenamento_sem_suporte`.

## Comparação de texto

Toda comparação deste documento ignora acentos, caixa e espaços repetidos. Palavra é a definida em [candidatos de trecho](../harness-interpretacao.md#declaração-no-harness-e-candidatos-de-trecho). Palavras de ligação (`a`, `as`, `o`, `os`, `e`, `de`, `da`, `do`, `das`, `dos`) não identificam sozinhas.

## Apelidos

Pessoa e equipamento têm `apelidos`, lista opcional de textos.

| Regra | Recusa |
| --- | --- |
| De 1 a 40 caracteres, sem espaço nas bordas nem caractere de controle, com ao menos uma palavra que não seja de ligação | `apelido_invalido` |
| No máximo 5 por cadastro | `limite_apelidos` |
| Diferente do nome e dos outros apelidos do próprio cadastro | `apelido_duplicado` |
| Diferente de nome ou apelido de outro cadastro do mesmo grupo, ativo ou inativo | `apelido_em_uso` |

- **Grupos:** pessoas formam um grupo. Equipamentos, inclusive a mesa, e [conjuntos](../dominio/equipamentos/conjunto-equipamentos.md) formam outro. O mesmo texto pode existir nos dois.
- **A recusa vale nos dois sentidos.** Cadastrar, renomear ou criar conjunto com um texto que já é apelido no grupo também é `apelido_em_uso`, em qualquer interface. Nomes iguais entre si continuam aceitos na CLI e no terminal, e recusados por voz com `nome_duplicado`.
- A recusa informa `outro: { id, nome }` somente a quem pode ler esses campos. Decisão do usuário em 30/12/2026.
- A conferência e a gravação ocorrem na mesma transação. Inativar conserva os apelidos, por isso reativar não gera conflito.
- Apelido não concede acesso, não prova quem fala e não muda nome, ID ou histórico.

### Operações

| Operação | CLI | Resultado |
| --- | --- | --- |
| `pessoa_adicionar_apelido` | `pessoa adicionar-apelido --id ID --apelido TEXTO` | `apelido_adicionado` |
| `pessoa_remover_apelido` | `pessoa remover-apelido --id ID --apelido TEXTO` | `apelido_removido` |
| `equipamento_adicionar_apelido` | `equipamento adicionar-apelido --id ID --apelido TEXTO` | `apelido_adicionado` |
| `equipamento_remover_apelido` | `equipamento remover-apelido --id ID --apelido TEXTO` | `apelido_removido` |

CLI e terminal as oferecem pelo catálogo comum. Remover apelido ausente é `apelido_nao_encontrado`. `pessoa_consultar` e `equipamento_consultar` devolvem `apelidos`, vazia quando não houver. As listagens não mudam.

### Dados anteriores

Cadastro sem `apelidos` é válido e equivale à lista vazia, sem migração. Na leitura, um valor que não atenda à regra é ignorado e não invalida o banco. Alterar outro campo preserva os apelidos. Uma versão anterior do programa que regrave a pessoa descarta o campo.

## Aviso ao salvar

Cadastrar, renomear, alterar atributos ou adicionar apelido grava e devolve `avisos`, lista omitida quando vazia. O aviso não bloqueia e compara somente cadastros ativos do mesmo grupo.

| Motivo | Quando |
| --- | --- |
| `nome_contido` | Todas as palavras que identificam um nome ou apelido estão em outro, como "Violão" e "Retorno do violão". |
| `descricao_igual` | Outro equipamento tem o mesmo tipo, a mesma cor e a mesma conexão, todos informados. |

Cada aviso é `{ motivo, outro: { id, nome } }`. A CLI o inclui na resposta e o terminal o mostra após salvar. Por voz, não é anunciado neste recorte.

## Resolução local

Para cada tipo de candidato, a aplicação procura no pedido passagens que citem um cadastro. Uma passagem é uma sequência contínua de palavras.

1. **Nome ou apelido completo.** A passagem tem todas as palavras do nome ou do apelido, na ordem.
2. **Descrição do equipamento.** A passagem começa pela palavra do tipo e segue com valores de `cor`, `conexao`, `modelo` ou `fabricante`, em qualquer ordem, entre palavras de ligação ou não. Exige ao menos um atributo.
   - `conexao` corresponde a "sem fio" e "com fio".
   - A cor ignora a terminação `o` ou `a`: "vermelha" corresponde a `vermelho`.
   - O tipo aceita sinônimos fixos: `microfone` e "mic"; `fone` e "retorno". Outro tipo só corresponde à própria palavra.
   - Atributo não informado no cadastro é desconhecido e não corresponde.
3. **Parte do nome.** Ao menos uma palavra que identifica, dita fora das passagens das regras 1 e 2.

### Escolha entre passagens

- **O nome mais longo vence.** Um nome ou apelido completo contido na passagem de outro nome ou apelido não conta ali. Em "o retorno do violão", só o retorno é citado. Se "violão" também aparecer em outro ponto da frase, os dois são citados.
- **Atributo contrário exclui.** Um equipamento cujo `cor` ou `conexao` cadastrado contraria a passagem não é candidato por ela, mesmo que o nome corresponda. "Microfone azul", cadastrado como `com_fio`, não atende a "microfone azul sem fio".
- **Nome e descrição na mesma passagem não se sobrepõem.** Se um cadastro corresponde pelo nome e outro pela descrição, os dois ficam ambíguos.
- **Empate é ambíguo.** Dois cadastros que correspondem pela mesma regra à mesma passagem ficam ambíguos. Na regra 3 vale a comparação atual por palavras ditas.
- Quem corresponde pela regra 1 ou 2, sem empate, não fica ambíguo por palavras em comum com outro cadastro.

Escolher um candidato ambíguo resulta em `duvida` com `alvo_indefinido`, sem plano nem escrita, como hoje.

### Contexto não desempata

Uso no evento, [conjunto](../dominio/equipamentos/conjunto-equipamentos.md) e equipamento habitual, nesta ordem, servem para ordenar as opções de uma pergunta. Nenhum deles escolhe o alvo, remove a ambiguidade ou acrescenta ação.

### Exemplos

Cadastro: Violão, Retorno do violão, "Fone 2" (`fone`, verde), "Microfone 4" (`microfone`, verde, `sem_fio`), Microfone azul com fio e Microfone azul sem fio.

| Pedido | Resultado |
| --- | --- |
| "estou tocando o violão e usando o retorno do violão" | Violão e Retorno do violão, sem ambiguidade |
| "estou usando o retorno do violão" | Só Retorno do violão |
| "microfone verde e retorno verde" | Microfone 4 e Fone 2, pela descrição |
| "microfone azul" | Os dois azuis, ambíguos |
| "microfone azul sem fio" | Só o sem fio |

## Autorização e envio ao provedor

- Cada campo só é usado com a leitura concedida: `ler_pessoa_apelidos`, `ler_equipamento_apelidos`, `ler_equipamento_cor`, `ler_equipamento_conexao`, `ler_equipamento_fabricante`, além de `ler_equipamento_tipo` e `ler_equipamento_modelo`, que já existem. Sem uma delas, aquele campo não participa, e os demais seguem valendo.
- As concessões são avaliadas no mesmo [retrato](../dominio/acesso/gestao-acesso.md) das operações. Só quem tem `todas` as recebe sem nova concessão.
- **Atributo sem permissão e ambiguidade.** Quando a falta de concessão impede comparar um atributo dito, o candidato que corresponderia pelo nome fica ambíguo com os do mesmo tipo. O sistema não informa qual atributo faltou.
- O rótulo enviado continua formado apenas por palavras do pedido. Apelido, atributo ou nome que não foi dito não sai do computador, dentro do que a PU-36 autorizou.

## Critérios de aceite

- `APELIDO-UNICO`: cada recusa da tabela ocorre sem gravar, nos dois sentidos e entre equipamento, mesa e conjunto; pessoa e equipamento podem repetir o texto.
- `APELIDO-PRESERVADO`: dados sem o campo continuam válidos, e alterar nome, papel ou atributo conserva os apelidos.
- `CADASTRO-AVISO-AMBIGUIDADE`: nome contido e descrição igual gravam com aviso; inativo não gera aviso.
- `IDENTIFICACAO-RESOLUCAO`: os exemplos acima e as regras de escolha produzem os candidatos e as marcas de ambiguidade descritos.
- `IDENTIFICACAO-SEM-ESCOLHA-IMPLICITA`: evento, conjunto e hábito não alteram candidatos, ambiguidade nem ações.
- `IDENTIFICACAO-ACL`: sem a leitura de um campo, ele não participa; o envio ao Jev contém somente palavras do pedido.

## Validação

Regras puras em teste unitário; operações pela CLI e pelo terminal em banco temporário; e o laço de cadastro com Jev simulado, conferindo o corpo enviado e a ausência de escrita na dúvida. Não exige mesa nem provedor real.
