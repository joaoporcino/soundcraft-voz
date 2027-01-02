---
nome: "Configuração do serviço de voz"
resumo: "Caminhos e limites locais para a escuta e o cadastro por voz."
status: "em_construcao"
ultima_alteracao: "2027-01-01"
links_referencia: ["origem-voz.md","../../harness-interpretacao.md","../instalacao/configuracoes-instalacao.md","../../interfaces/cli/especificacao.md","../../interfaces/tui/especificacao.md"]
---
## Situação atual

- Entregas: VOZ-PALAVRA-DE-AVISO, INSTALADOR

# Configuração do serviço de voz

## Registro e operações

A [instalação](../instalacao/configuracoes-instalacao.md) guarda um único `cadastros.servicoVoz` no JSON, junto à [palavra de aviso](origem-voz.md#palavra-de-aviso). Sem registro, a revisão é zero e todos os campos estão ausentes. A primeira mudança cria a revisão 1. Cada mudança incrementa a revisão, inclusive ao limpar o último campo.

- `transcricao` usa `adapter` igual a `parakeet-local`. `python` identifica o executável e `modelo` a pasta do modelo. São textos de até 4096 caracteres, com conteúdo e sem quebra de linha. O consumidor verifica a existência.
- `interpretacao` usa `adapter` igual a `jev`. Os [limites (PU-30)](../../harness-interpretacao.md#execução-do-cadastro-por-voz) incluem `confiancaMinima`, `limiarSim` e `limiarNao` de 0 a 1, com sim maior que não quando ambos existem. `passo` (PU-28) é inteiro de 1 a 100 pontos. O campo legado `maximoAcoes` continua aceito no registro como inteiro positivo. Ele não participa da configuração efetiva, da validação da escuta nem da edição na TUI e no instalador.

Na [CLI](../../interfaces/cli/especificacao.md) e no [terminal](../../interfaces/tui/especificacao.md), `instalacao_servico_voz_definir` exige a revisão consultada, preserva campos omitidos e remove os indicados em `limpar`. O domínio recusa valores inválidos, nomes desconhecidos e atribuição e limpeza simultâneas do mesmo campo com `configuracao_voz_invalida`. Revisão divergente dá `conflito_revisao`. A resposta traz `servico` e estado `servico_salvo` ou `inalterado`. O SQLite experimental responde `armazenamento_sem_suporte`.

`instalacao_servico_voz_consultar` retorna `lido` com `servico`, incluindo o registro, `credencialJev` e `faltam` com listas `escutar` e `cadastrar`. Ambas exigem caminhos, confiança e presença da credencial. Escutar exige passo e cadastrar exige os dois limiares. A consulta, a ficha da instalação e a resposta da definição incluem a situação e a origem conforme o [contrato da credencial](../../aplicacao/casos/instalacao/credencial-jev.md). A consulta verifica a presença da credencial sem ler a chave.

## Limites dos pedidos

`limites` guarda até onde um pedido de voz pode ir neste local. Em 01/01/2027, o usuário decidiu que eles são parâmetros da instalação, com um grupo para a master, outro para os auxiliares e exceção opcional por auxiliar. A parte só existe no registro depois que algum limite é definido. Registro anterior, sem ela, continua válido. Uma versão anterior do programa recusa o registro que já a tem.

| Campo | Opção na CLI | Valor | Sugestão |
| --- | --- | --- | --- |
| `nivelMaster` | `--nivel-master` | nível máximo de um canal na principal, de 1 a 100 pontos | 75 |
| `passoMaster` | `--passo-master` | mudança na principal sem confirmar, de 1 a 100 pontos | 5 |
| `nivelAuxiliares` | `--nivel-auxiliares` | nível máximo de um canal em cada auxiliar | 70 |
| `passoAuxiliares` | `--passo-auxiliares` | mudança nos auxiliares sem confirmar | 10 |
| `excecoesAuxiliares` | `--excecoes-auxiliares` | texto `auxiliar=nível` ou `auxiliar=nível/passo`, separado por vírgula, como `3=80/15, 5=60` | nenhuma |
| `atrasoMaximoS` | `--atraso-maximo-s` | segundos depois da fala em que o pedido ainda vale, de 3 a 300 | 15 |
| `duracaoMaximaS` | `--duracao-maxima-s` | duração do pedido com palavra de fim, de 10 a 900 segundos | 120 |
| `silencioMaximoS` | `--silencio-maximo-s` | silêncio que cancela o pedido com palavra de fim, de 5 a 300 segundos | 20 |

- O que a exceção não diz vem do grupo. A exceção vale pelo número do auxiliar, em qualquer mesa da instalação. Auxiliar repetido ou texto fora do formato é recusado.
- As sugestões são pontos de partida, sem medição em uso. Na escala da Ui24R, 75 pontos equivalem a −0,5 dB e 70 a −2,4 dB.
- Sem valor gravado, os três tempos usam a sugestão. Os níveis não têm padrão: o [laço](../../aplicacao/casos/voz/executar-pedido-pelo-laco.md#limites-de-nível) não ajusta a mesa real na saída sem limite e passo definidos.
- A consulta devolve `limitesSugeridos` para o formulário. Só o terminal administrativo altera os limites, e nenhuma operação de voz os alcança. A mudança vale na próxima escuta.

## Composição efetiva

Os cinco valores de ambiente da [CLI](../../interfaces/cli/especificacao.md#convenções-para-os-comandos-gerados) prevalecem somente na composição. A antiga variável `SOUNDCRAFT_VOZ_MAXIMO_ACOES` é ignorada. Variável vazia deixa o campo ausente. PU-28 e PU-30 seguem abertas, sem padrões. O campo `efetiva` mostra os caminhos e limites da execução. A validação ocorre após combinar os valores e informa em `invalidos` os campos fora da faixa ou os limiares incompatíveis. As listas `faltam` usam os valores efetivos. A edição usa o registro salvo. A [escuta](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli) exige os campos de escuta e, com cadastro habilitado, também os de cadastro.
