---
nome: "Cadastro local da instalação"
resumo: "Contrato de registro e consulta da topologia cadastrada da instalação em repositório JSON."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../dominio/instalacao/conexao-portas.md", "../dominio/mesa/roteamento-mesa.md", "../interfaces/cli/especificacao.md"]
---

## Situação atual

- Entregas: CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, INSTALACAO-VINCULO-ENTRADA

# Cadastro local da instalação

## Objetivo

Registrar e consultar um levantamento de instalação, incluindo mesa, equipamentos, conexões e pendências. Os casos de uso trabalham com uma porta de repositório. A composição local usa arquivo JSON.

## Contrato do documento

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.cadastro_instalacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/cadastro-instalacao.md",
  "campos": [
    {"nome": "formato", "tipo": "texto", "restricoes": "Obrigatório. Valor soundcraft.cadastro_instalacao.v1."},
    {"nome": "estado", "tipo": "texto", "restricoes": "Obrigatório. Nesta versão, levantamento informado pelo operador."},
    {"nome": "mesa", "tipo": "objeto", "restricoes": "Obrigatório. id, tipo, marca e modelo são textos não vazios. portas e saidasLogicas são listas com id único em cada lista. Cada porta e saída tem tipo textual."},
    {"nome": "equipamentos", "tipo": "lista", "restricoes": "Obrigatória. Cada item tem id único, nome e tipo. portas é opcional e deve conter id único por equipamento. vias é opcional e usa número positivo único e referências pontoPalco e pontoLadoMesa às portas do próprio equipamento."},
    {"nome": "conexoesPortas", "tipo": "lista", "restricoes": "Obrigatória. extremidadeA e extremidadeB referenciam portas existentes por equipamento e porta. Um par de extremidades distintas só pode aparecer uma vez, em qualquer ordem. sentidoSinal informado deve usar A_para_B, B_para_A, bidirecional ou desconhecido."},
    {"nome": "fontesNoMixer", "tipo": "lista", "restricoes": "Obrigatória. Cada item referencia equipamento cadastrado e contém canaisMesaInformados com um ou mais inteiros positivos distintos, opcional quando há entradaFisica. porta e entradaFisica seguem o vínculo com a entrada da mesa. origemDoPatch pode permanecer nula."},
    {"nome": "retornosDeOuvido", "tipo": "lista", "restricoes": "Obrigatória. Cada item referencia uma medusa e uma via existente. O par medusa e via é único. saidaLogicaMesa e portaFisicaMesa referenciam saídas da mesa ou são nulas quando desconhecidas."},
    {"nome": "musicos", "tipo": "lista", "restricoes": "Opcional. Pessoas cadastradas localmente. Ausência equivale a lista vazia."},
    {"nome": "escolhasRetorno", "tipo": "lista", "restricoes": "Opcional. Escolha atual de equipamento e via por músico. Ausência equivale a lista vazia."},
    {"nome": "cadastros", "tipo": "objeto", "restricoes": "Opcional. Extensão soundcraft.cadastros_locais.v1. Ausência equivale a cadastros vazios."},
    {"nome": "referencias", "tipo": "objeto", "restricoes": "Opcional. Informações documentais fornecidas pelo operador."},
    {"nome": "pendencias", "tipo": "lista", "restricoes": "Opcional. Itens com assunto e confirmar em texto."}
  ],
  "referencias_entidades": ["modelo.equipamento_mesa", "modelo.conexao_portas"]
}
```

O documento guarda dados cadastrados. Campos de roteamento não informados podem permanecer pendentes. A consulta preserva campos descritivos adicionais e continua disponível com a mesa desconectada.

As coleções opcionais `musicos` e `escolhasRetorno` seguem o [contrato de escolha local](escolha-retorno-local.md).

O [vínculo de equipamento com a entrada da mesa](../dominio/instalacao/vinculo-entrada.md) acrescenta `porta` e `entradaFisica` aos itens de `fontesNoMixer` e o contador `revisaoVinculos`. Com `entradaFisica`, `canaisMesaInformados` é opcional.

## Operações locais

A composição seleciona o repositório local da instalação. O caminho padrão é `dados/instalacao.local.json` relativo à raiz da aplicação. Os comandos aceitam `--repositorio CAMINHO` para selecionar outro arquivo na invocação. A pasta do destino deve existir. O [cadastro inicial](casos/instalacao/passos-instalacao.md#cadastro-inicial) do instalador cria a pasta.

`instalacao registrar --arquivo ORIGEM` lê e valida o JSON de origem, depois chama `registrar(cadastro)` no repositório selecionado. Cada destino guarda um documento. A publicação de um documento completo usa ligação exclusiva no mesmo sistema de arquivos. Destino existente, inclusive sob registro concorrente, é recusado com `cadastro_ja_existe`.

`instalacao ler` chama `ler()` e valida o documento retornado. `instalacao opcoes-retorno` usa a mesma leitura validada e publica `estado: lido`, `mesa` (ID), `equipamentos` (ID, nome e tipo), `fontes` (ID e nome do equipamento e canais de mesa informados) e `retornos` (medusa, via, saída lógica, porta física e situação). A situação é `mapeado` quando ambos os pontos da mesa estão resolvidos no cadastro. Nos demais casos, é `mapeamento_pendente` e mantém os valores desconhecidos como nulos. A consulta oferece dados para a escolha de retorno no terminal local. O mapeamento cadastrado não concede permissão nem comprova sinal na mesa.

Em caso de sucesso, o registro retorna `{estado: registrado, mesa}` com o ID da mesa, e a leitura completa retorna `{estado: lido, cadastro}`. A autorização dos comandos segue o contexto de execução local do despachante. Resultados de falha incluem `cadastro_ausente`, `arquivo_ilegivel`, `json_invalido`, `cadastro_invalido`, `cadastro_ja_existe` e `falha_gravacao`. `cadastro_invalido` inclui o caminho do campo ou item recusado. Os códigos de saída seguem a convenção da CLI.

## Consulta da topologia

`instalacao_topologia_consultar` lê e valida o documento e responde `{estado: lido, mesa, conexoes, fontes, retornos, pendencias}` com nomes legíveis, para o [terminal](../interfaces/tui/especificacao.md#instalação-levantamento-cadastrado). Não grava. A mesa traz marca, modelo e as quantidades de portas e saídas lógicas. A conexão de rede cadastrada, as referências e as pessoas ficam fora, e um endereço IP em texto livre é substituído por `[endereço de rede]`. A autorização é a de `instalacao ler`.

Para `cadastro_ausente`, `arquivo_ilegivel` e `json_invalido`, a composição oferece um texto legível com o caminho do arquivo em uso. A CLI o escreve em `stderr` e o terminal o mostra na tela. Os resultados e os códigos de saída não mudam.

## Edições pontuais pelo operador

A gestão inicial pela CLI é do [terminal local](../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador). As edições usam a mesma porta JSON de registro e consulta e aceitam o mesmo repositório alternativo.

| Comando | Campos editáveis |
| --- | --- |
| `instalacao porta atualizar --equipamento ID --porta ID` | `--nome NOME` e `--tipo TIPO` descritivos. As referências pelo ID da porta permanecem. Ao menos um campo é obrigatório. |
| `instalacao fonte atualizar-canais --equipamento ID --canais 1,2` | Lista completa de canais informados da fonte existente. Os canais são inteiros positivos distintos. Se houver várias entradas de fonte com o mesmo ID de equipamento, a edição é recusada com `fonte_ambigua`. |
| `instalacao retorno atualizar --medusa ID --via N` | Mapeamentos `--saida-logica ID` e `--porta-fisica ID`. Use `--limpar-saida-logica true` ou `--limpar-porta-fisica true` para registrar o campo como desconhecido (nulo). Informe ao menos uma alteração e mantenha cada opção de limpar distinta da opção de definir o mesmo campo. |

A edição lê a versão mais recente do documento sob a trava de escrita, valida o cadastro inteiro e publica o resultado por substituição atômica. Vínculos de retorno de músicos continuam sujeitos à validação comum do cadastro, inclusive a exclusividade da saída lógica. A edição grava somente o levantamento JSON e não envia comandos à mesa.

No Windows, a substituição que falhar com `EPERM` pode ser repetida até quatro vezes sob a mesma trava, usando o documento temporário já validado. A transformação executa uma vez. Se o erro persistir, o repositório retorna `falha_gravacao` e preserva a versão anterior.

O sucesso retorna `estado: atualizado` e o item atualizado. Alvo inexistente retorna `nao_encontrado`. Campos incompatíveis ou sem alteração solicitada retornam `alteracao_invalida`. Referência ou cadastro inválido retorna `cadastro_invalido` com o campo recusado. A disputa pela trava retorna `repositorio_ocupado`. Nenhuma recusa publica a alteração.

## Cadastros e ACL no JSON

O executável usa o adapter JSON para instalações, pessoas, papéis, equipes, equipamentos, eventos, etapas, conexões, patch e ACL. `SOUNDCRAFT_BANCO` seleciona um JSON de instalação existente. Sem a variável, a composição usa `dados/instalacao.local.json`. A abertura e a consulta não criam arquivos. Os dois agem como [terminal local administrador](../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador); `SOUNDCRAFT_OPERADOR` não é lida.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.cadastros_locais_json",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/cadastro-instalacao.md",
  "campos": [
    {"nome": "formato", "tipo": "texto", "restricoes": "Obrigatório. Valor soundcraft.cadastros_locais.v1."},
    {"nome": "pessoas", "tipo": "lista", "restricoes": "Obrigatória. Pessoas por ID único, com opções que referenciam papéis e equipamentos da instalação."},
    {"nome": "papeis", "tipo": "lista", "restricoes": "Obrigatória. Papéis por ID único."},
    {"nome": "equipes", "tipo": "lista", "restricoes": "Obrigatória. Equipes por ID único. Integrantes e opções de papel referenciam os catálogos da instalação."},
    {"nome": "pessoasInativas", "tipo": "lista", "restricoes": "Obrigatória. IDs de pessoas inativas."},
    {"nome": "equipamentosInativos", "tipo": "lista", "restricoes": "Obrigatória. IDs de equipamentos inativos no catálogo da topologia."},
    {"nome": "eventos", "tipo": "lista", "restricoes": "Obrigatória. Cada evento tem ID único, participantes, usosEquipamento, etapas e revisao com encarnacao positiva e contador não negativo."},
    {"nome": "ultimaEncarnacao", "tipo": "inteiro", "restricoes": "Contador não negativo da última encarnação atribuída a um evento."},
    {"nome": "ultimoEvento", "tipo": "texto ou nulo", "restricoes": "ID do último evento selecionado ou nulo."},
    {"nome": "acl", "tipo": "objeto", "restricoes": "Revisão não negativa e regras com papel, contexto, permissão e escopo."},
    {"nome": "conexoesMesa", "tipo": "lista", "restricoes": "Obrigatória. Conexões revisionadas por ID de mesa único."},
    {"nome": "patchesMesa", "tipo": "lista", "restricoes": "Obrigatória. Patches revisionados por ID de mesa único."},
    {"nome": "vinculosEntradaComputador", "tipo": "lista", "restricoes": "Opcional. Vínculos de pessoa com dispositivo, API e via do computador, conforme dominio/voz/vinculo-entrada-computador.md."},
    {"nome": "revisaoEntradasComputador", "tipo": "inteiro", "restricoes": "Opcional. Revisão não negativa desses vínculos."}
  ],
  "referencias_entidades": ["modelo.cadastro_instalacao", "modelo.evento"]
}
```

`evento adicionar-participante --retorno-digital N` registra o número de retorno informado na escala. `evento adicionar-equipamento --canal N` registra o canal informado no uso. Os valores são inteiros positivos. Use o mesmo `--canal` ao remover o uso. Essas atribuições pertencem ao evento e não alteram o roteamento da instalação.

`equipamento consultar` usa o catálogo existente da instalação. Portas do levantamento podem ter apenas a descrição `tipo`. A função de áudio é exibida quando cadastrada. O operador pode cadastrá-la com `equipamento atualizar-porta --funcao-audio`.

As revisões de evento, ACL, conexão e patch são comparadas sob a trava antes da gravação. A administração da ACL exige o papel administrador no evento selecionado. A recuperação desse papel é reservada ao instalador. Ao excluir um evento sem etapas, o adapter retira suas concessões e avança a revisão da ACL se havia regras para o evento. Inativar um equipamento retira suas fontes e vias das opções para novas escolhas de retorno.

## Critérios de aceite

- Registrar e ler pelo executável com o mesmo repositório e obter o cadastro de volta, incluindo referências e pendências.
- Recusar documento malformado, referência inexistente e cadastro duplicado. Dois registros concorrentes ao mesmo destino publicam um único documento completo.
- Registrar e consultar opções sem informar repositório em cada comando. A consulta resolve as fontes a partir dos equipamentos e distingue um retorno mapeado de outro com patch pendente.
- Consultar a topologia pelo terminal com nomes legíveis, sem gravar nem mostrar endereço de rede.
- Com arquivo ausente, informar o caminho e orientar, sem criar arquivo e sem mudar o JSON da CLI.
- Criar cadastros pela CLI, reabrir o JSON e recuperar os registros. Verificar recusa de acesso, revisão vencida e preservação da topologia.
