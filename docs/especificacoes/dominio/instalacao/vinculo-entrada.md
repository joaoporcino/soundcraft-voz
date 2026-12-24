---
nome: "Vínculo de equipamento com a entrada da mesa"
resumo: "Contrato para registrar em que entrada física da mesa está a porta de um equipamento, e sua relação com o patch observado."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../aplicacao/cadastro-instalacao.md", "../mesa/roteamento-mesa.md", "../equipamentos/equipamento.md", "conexao-portas.md", "../acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: INSTALACAO-VINCULO-ENTRADA, VOZ-CADASTROS, INTERFACE-TUI
- Estado: domínio, persistência JSON, CLI e terminal com código simulado. Voz pendente.

# Vínculo de equipamento com a entrada da mesa

## Finalidade

Registrar a informação do operador "o microfone do João está na entrada 5". Hoje o levantamento guarda `fontesNoMixer` com canais informados, e só `instalacao fonte atualizar-canais` altera uma fonte que já existe. Nenhuma operação cria ou remove o vínculo de um equipamento cadastrado.

O vínculo é uma declaração de cadastro. Ele não comprova cabo, sinal nem roteamento e não envia comandos à mesa.

O dispositivo do computador que leva a voz de uma pessoa é outro cadastro: o [vínculo com a entrada do computador](../voz/vinculo-entrada-computador.md), com operações `entrada_computador_*`.

## Contrato

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.vinculo_entrada",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/instalacao/vinculo-entrada.md",
  "campos": [
    {"nome": "equipamento", "tipo": "referencia a modelo.equipamento", "restricoes": "obrigatorio; equipamento cadastrado e ativo, diferente da mesa"},
    {"nome": "porta", "tipo": "identificador local", "restricoes": "obrigatorio no vinculo criado por esta operacao; porta do proprio equipamento; funcaoAudio saida ou ambas quando cadastrada; o par equipamento e porta e unico"},
    {"nome": "entradaFisica", "tipo": "inteiro", "restricoes": "opcional; entrada fisica da Ui24R de 1 a 20, como a origem hw do patch; no maximo um vinculo por entrada"},
    {"nome": "canaisMesaInformados", "tipo": "lista de inteiro", "restricoes": "opcional; canais de 1 a 24 informados pelo operador, distintos; ao menos entradaFisica ou um canal"}
  ],
  "referencias_entidades": ["modelo.equipamento", "modelo.patch_mesa_cadastrado", "modelo.cadastro_instalacao"]
}
```

O vínculo é um item de `fontesNoMixer` no [cadastro da instalação](../../aplicacao/cadastro-instalacao.md#contrato-do-documento), com os campos novos `porta` e `entradaFisica`. O documento ganha `revisaoVinculos`, inteiro que começa em zero e avança a cada alteração de um vínculo. Não há coleção paralela.

A [conexão entre portas](conexao-portas.md) continua representando cabos. Um microfone ligado por uma medusa não tem cabo direto até a mesa, por isso o vínculo não grava uma conexão direta.

## Compatibilidade

- Itens atuais, só com `equipamento` e `canaisMesaInformados`, continuam válidos.
- Definir o vínculo de um equipamento que tem um único item sem `porta` completa esse item e preserva os canais. Com mais de um item sem porta, recusar com `fonte_ambigua`.
- `definir` sem `canal` sobre o item sem `porta` preserva os canais; com `canal`, o valor recebido os substitui. A faixa de 1 a 24 vale para itens com `porta` ou `entradaFisica`; o item do levantamento sem os dois continua aceitando qualquer canal positivo.
- A consulta lista todos os itens, inclusive os que ainda não têm `porta`. `instalacao fonte atualizar-canais` que muda os canais também avança `revisaoVinculos`.
- `canaisMesaInformados` passa a ser opcional quando há `entradaFisica`. Uma versão anterior da aplicação recusa esse documento como `cadastro_invalido`. Os consumidores atuais (`opcoes-retorno` e a escolha de retorno) precisam tratar a lista ausente como vazia.

## Relação com o patch observado

A entrada física e o canal são números independentes. O canal efetivo vem das rotas `entrada` do [patch cadastrado](../mesa/roteamento-mesa.md#cadastro-do-patch-observado) cuja `origem` é a `entradaFisica`. A consulta devolve `canaisPatch` e `situacao`. Nada disso é gravado no vínculo.

| `situacao` | Condição |
| --- | --- |
| `sem_patch` | A mesa não tem patch confirmado. `canaisPatch` é nulo. |
| `sem_entrada` | O vínculo só tem canais informados. |
| `entrada_sem_rota` | Há patch e nenhuma rota conhecida usa a entrada. |
| `confere` | Há rota, e os canais informados estão ausentes ou contidos nas rotas. |
| `divergente` | Há rota e algum canal informado não a usa. O cadastro não é corrigido sozinho. |

## Operações

As três entram no [catálogo comum](../../interfaces/indice.md#catálogo-comum-e-exposição-por-interface), expostas à CLI e ao terminal. `definir` e `remover` entram no harness conforme os [cadastros por voz](../../harness-interpretacao.md#cadastros-por-voz).

| Operação | CLI | Parâmetros | Sucesso |
| --- | --- | --- | --- |
| `vinculo_entrada_consultar` | `instalacao vinculo consultar` | `mesa` | `lido`, com `revisao` e os vínculos com `canaisPatch` e `situacao`. |
| `vinculo_entrada_definir` | `instalacao vinculo definir` | `mesa`, `equipamento`, `porta`, `entrada` e `canal` opcionais (ao menos um), `revisao` | `vinculo_salvo`, ou `inalterado`. |
| `vinculo_entrada_remover` | `instalacao vinculo remover` | `mesa`, `equipamento`, `porta`, `revisao` | `vinculo_removido`. |

- `definir` para o mesmo equipamento e porta substitui a entrada e os canais informados pelos valores recebidos.
- Recusas, sem escrita: `mesa_nao_encontrada_ou_inativa`, `equipamento_invalido` (ausente, inativo ou a própria mesa), `porta_invalida`, `alteracao_invalida` (sem `entrada` nem `canal`), `entrada_ocupada` (informa o equipamento que a ocupa e não o desloca), `fonte_ambigua`, `vinculo_em_uso` (remoção do último item de um equipamento usado numa escolha de retorno), `conflito_revisao`, `repositorio_ocupado` e `falha_gravacao`. Vínculo ausente na remoção retorna `nao_encontrado`.
- A validação e a escrita ocorrem sob a mesma trava do documento.
- A autorização segue a das demais operações de gestão: terminal local na CLI e na TUI. Na voz, `gestao_vinculo_entrada_definir` e `gestao_vinculo_entrada_remover` no escopo `{cadastro: "instalacao"}`, que os [perfis iniciais](../acesso/gestao-acesso.md#perfis-iniciais-pu-05) dão só ao administrador.

## Identidade

A cadeia da [identidade na voz](../acesso/gestao-acesso.md#identidade-na-voz) passa a poder ser montada assim: uso do equipamento no evento (equipamento e pessoa), vínculo (equipamento e entrada física), patch (entrada e canal) e via capturada. O vínculo sozinho não identifica ninguém. Qualquer alteração avança `revisaoVinculos`, e um pedido capturado com revisão anterior é descartado. A composição dessa cadeia com a captura é trabalho da origem de voz (VOZ-ORIGEM).

## Critérios de aceite

- Pela CLI sobre documento temporário: definir, consultar em novo processo e remover, com o mesmo ID de operação no terminal.
- Recusar entrada ocupada, porta de outro equipamento, equipamento inativo, faixa inválida e revisão vencida, com o documento inalterado.
- Com patch cadastrado, mostrar `confere`, `divergente` e `entrada_sem_rota`; sem patch, `sem_patch`.
- Ler um documento anterior ao contrato e preservar os campos dos itens que não mudaram.

## Canal em uso (proposta, PU-31)

Proposta de 23/12/2026, a pedido do usuário, com três opções para o usuário decidir. A PU continua aberta até a confirmação. (a) Flag manual "em uso" no canal: é mais simples, mas alguém precisa atualizá-la a cada troca de palco; se for esquecida, um canal ativo fica fora do contexto do Jev, ou o inverso. (b) Cálculo pelo cadastro: está em uso quando o vínculo da entrada leva, na ponta, a um equipamento de entrada ou de saída de áudio (microfone, instrumento, caixa); se a cadeia passa só por equipamentos de conexão, como medusa ou multicabo, não está em uso. Depende da operação de vínculo e não exige manutenção. (c) Meio-termo: começa com a flag e passa ao cálculo quando o vínculo existir; a flag fica como ajuste manual. O custo no Jev é o mesmo nas três opções. Falta a decisão do usuário.

Decisão pendente em [suas pendências](../../../suas-pendencias.md) (PU-31).
