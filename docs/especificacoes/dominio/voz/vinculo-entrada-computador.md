---
nome: "Vínculo de pessoa com a entrada de áudio do computador"
resumo: "Contrato para guardar de qual dispositivo, API e via do computador vem a voz de cada pessoa."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["entrada-audio.md", "canal-captura.md", "origem-voz.md", "origem-microfone-mesa.md", "../instalacao/vinculo-entrada.md", "../../integracoes/capturador-audio.md", "../../aplicacao/cadastro-instalacao.md"]
---
## Situação atual

- Entregas: VOZ-VINCULO-ENTRADA-COMPUTADOR, INTERFACE-TUI, INTERFACE-CLI, PILOTO-VOZ-CLI
- Estado: domínio, persistência JSON, CLI, uso por `retorno testar-voz` e [tela da TUI](../../interfaces/tui/especificacao.md#tui-07-áudio-e-voz), com descoberta e captura simuladas.

# Vínculo de pessoa com a entrada de áudio do computador

## Finalidade

Guardar de onde vem, no computador, a voz de uma pessoa: o microfone ou a interface de áudio que o sistema enxerga e a via dentro dela. A via pode levar um canal da mesa (USB DAW) ou um microfone que não passa pela mesa, como o microfone do computador ou um headset.

Este não é o [vínculo de equipamento com a entrada da mesa](../instalacao/vinculo-entrada.md): aquele diz em que entrada **física da mesa** está a porta de um equipamento; este diz em que **dispositivo do computador** está a voz de uma pessoa. Nenhum dos dois cria, altera ou comprova o outro. As operações deste usam o prefixo `entrada_computador_`; as daquele, `vinculo_entrada_`.

É um cadastro da instalação, sem relação com um evento. Pela decisão de 24/12/2026, ele serve ao que não passa pela mesa. No [USB da mesa](entrada-usb-mesa.md), depois de cadastrado, a voz [segue quem usa o microfone no evento](origem-microfone-mesa.md#origens-do-momento) e o vínculo fixo não vale. Essa parte ainda não está implementada.

## Contrato

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.vinculo_entrada_computador",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/vinculo-entrada-computador.md",
  "campos": [
    {"nome": "pessoa", "tipo": "referencia a modelo.pessoa", "restricoes": "obrigatoria; cadastrada e ativa ao definir; no maximo um vinculo por pessoa"},
    {"nome": "dispositivo", "tipo": "texto", "restricoes": "obrigatorio; nome observado na descoberta, sem o indice"},
    {"nome": "api", "tipo": "texto", "restricoes": "obrigatoria; API de audio observada, como ASIO, Windows WASAPI ou MME"},
    {"nome": "via", "tipo": "inteiro", "restricoes": "obrigatoria; via do dispositivo de 1 a 64; o conjunto dispositivo, api e via tem no maximo uma pessoa"},
    {"nome": "canalMesa", "tipo": "inteiro", "restricoes": "opcional; canal da mesa de 1 a 24 que a via representa; ausente quando o microfone nao passa pela mesa"}
  ],
  "referencias_entidades": ["modelo.pessoa", "modelo.entrada_audio_sistema", "modelo.canal_captura"]
}
```

Os vínculos ficam no `cadastros` do [documento da instalação](../../aplicacao/cadastro-instalacao.md#contrato-do-documento), em `vinculosEntradaComputador`, com `revisaoEntradasComputador`, inteiro que começa em zero e avança a cada alteração. Os dois campos são opcionais: documento anterior continua válido e só os recebe na primeira definição.

`dispositivo`, `api` e `via` descrevem a [entrada](entrada-audio.md) e o [canal de captura](canal-captura.md) escolhidos; `canalMesa` é o campo de mesmo nome daquele contrato, aqui **declarado** por quem cadastra e sem evidência de roteamento.

## Identidade do dispositivo

O índice do dispositivo muda entre reinícios e reconexões. Só o nome e a API são gravados. Na comparação, ignoram-se maiúsculas, espaços das pontas e o prefixo `Windows ` da API (`WASAPI` e `Windows WASAPI` são a mesma). Dois dispositivos com o mesmo nome e API são `ambiguo`: nenhum é escolhido.

A consulta informa a `situacao` de cada vínculo contra a descoberta do momento. Nada disso é gravado.

| `situacao` | Condição |
| --- | --- |
| `disponivel` | Há um só dispositivo com o nome e a API, e a via existe nele. |
| `ausente` | A descoberta não traz o dispositivo. |
| `ambiguo` | Mais de um dispositivo com o mesmo nome e API. |
| `via_indisponivel` | O dispositivo tem menos vias que a gravada. |
| `nao_verificado` | A descoberta não respondeu: sem Python configurado, sem dependências ou com falha. A consulta responde assim mesmo. |

`disponivel` não comprova microfone ligado, sinal nem quem fala.

## Acesso

O vínculo não autentica quem fala e não concede permissão. Por [decisão do usuário](origem-voz.md#relações-e-regras), quem usar o microfone vinculado age com os acessos da pessoa vinculada, com a ACL e as revisões conferidas pelo executor no momento do efeito. Inativar a pessoa não apaga o vínculo: a consulta mostra `pessoaAtiva: false`, o par continua ocupado e a remoção é permitida. Quem consumir o vínculo precisa recusar pessoa inativa.

## Operações

Entram no [catálogo comum](../../interfaces/indice.md#catálogo-comum-e-exposição-por-interface), expostas à CLI e ao terminal, com autorização do [terminal local](../acesso/gestao-acesso.md#terminal-local-é-administrador). Não são expostas à voz nem ao harness. A tela do terminal é a [TUI-07](../../interfaces/tui/especificacao.md#tui-07-áudio-e-voz).

| Operação | CLI | Parâmetros | Sucesso |
| --- | --- | --- | --- |
| `entrada_computador_listar` | `audio entrada-computador listar` | nenhum | `lido`, com `entradas` (`nome`, `api`, `canais`, `ambigua` e, quando valem, `padrao` e `indisponivel`) |
| `entrada_computador_consultar` | `audio entrada-computador consultar` | nenhum | `lido`, com `revisao` e `vinculos`; `descoberta` quando não verificado |
| `entrada_computador_definir` | `audio entrada-computador definir` | `pessoa`, `dispositivo`, `api`, `via`, `canal-mesa` opcional, `revisao` | `vinculo_salvo` ou `inalterado` |
| `entrada_computador_remover` | `audio entrada-computador remover` | `pessoa`, `revisao` | `vinculo_removido` |

- `definir` substitui o vínculo da pessoa pelos valores recebidos; sem `canal-mesa`, o canal anterior deixa de valer.
- `definir` grava a declaração sem exigir que o dispositivo esteja ligado. A consulta mostra a situação.
- Recusas, sem escrita: `pessoa_nao_encontrada_ou_inativa`, `alteracao_invalida`, `via_ocupada` (informa a `pessoa` que a ocupa e não a desloca), `conflito_revisao`, `repositorio_ocupado` e `falha_gravacao`. Vínculo ausente na remoção retorna `nao_encontrado`.
- A validação e a escrita ocorrem sob a mesma trava do documento.
- A listagem só enumera e consulta formatos, sem abrir fluxo. A entrada padrão do Windows vem primeiro e `indisponivel` traz o motivo pelo qual a escuta não abre a entrada. O [backend de captura](../../integracoes/capturador-audio.md#backend-contínuo-sobre-sounddevice) é composto com ASIO. Falha retorna `falha`, com `motivo` e `orientacao`.
- O Python é o de `SOUNDCRAFT_PYTHON_CAPTURA` ou, sem ele, o de `SOUNDCRAFT_PYTHON`. Sem nenhuma das duas variáveis definidas, usa o do `.venv` na raiz do projeto (`.venv/Scripts/python.exe` no Windows, `.venv/bin/python` nos demais), se o arquivo existir, sem exigir reiniciar o terminal. Variável definida, mesmo vazia, dispensa a busca no `.venv`. A `orientacao` de Python ausente ou sem biblioteca traz, em linhas próprias, os comandos de instalação para rodar na pasta do projeto.

## Uso pela voz

`retorno testar-voz` e `retorno comissionar-voz` usam o vínculo da pessoa de `--pessoa` quando `--dispositivo` **e** `--api` são omitidos, pelo caso [resolver a entrada da pessoa](../../aplicacao/casos/voz/resolver-entrada-da-pessoa.md). Com os dois informados, o vínculo não é lido e a via vem do `canal_usb` do [arquivo do piloto](../../aplicacao/piloto-voz-retorno.md#teste-supervisionado-do-microfone-na-cli). Com um só, a invocação é recusada com `informe_dispositivo_e_api_ou_nenhum`. A voz só lê o vínculo: não o cria, altera ou remove.

- **Só captura com `disponivel`.** As demais condições recusam antes de abrir o áudio, sem escolher outro dispositivo.
- **Índice da hora.** Não há índice salvo. O dispositivo é aberto pelo índice da descoberta feita imediatamente antes da captura, com a mesma habilitação de ASIO, que muda a numeração. Depois de capturar, índice, nome e API informados pela captura precisam ser os descobertos; senão o trecho é descartado, sem transcrição.
- **Uma fonte por informação.** A via e o canal da mesa vêm do vínculo. O arquivo do piloto continua sendo a fonte do AUX, das fontes e das travas. Se ele declarar para a mesma pessoa um `canal_usb` diferente da via, ou um `canal_microfone` diferente do `canalMesa` (inclusive quando o vínculo não tem canal da mesa), a invocação é recusada. Os dois campos podem ser omitidos do arquivo.
- **Identidade.** Quem fala é a pessoa do vínculo usado, também no cadastro por voz. O operador do terminal não é o ator.

| `motivo` | Condição |
| --- | --- |
| `informe_dispositivo_e_api_ou_nenhum` | Só uma das duas opções. |
| `pessoa_fora_do_piloto` | A pessoa não está no arquivo do piloto, de onde vem o AUX. |
| `cadastros_indisponiveis` | O cadastro não pôde ser lido ou não guarda o vínculo. |
| `entrada_computador_nao_definida` | A pessoa não tem vínculo. A resposta traz `orientacao`. |
| `pessoa_inativa` | Pessoa do vínculo inativa. |
| `entrada_computador_divergente_do_piloto` | O arquivo declara outra via ou outro canal da mesa. |
| `entrada_computador_ausente`, `_ambiguo`, `_via_indisponivel`, `_nao_verificado` | A situação de mesmo nome. Sem descoberta, a resposta traz `descoberta` com motivo e orientação. |
| `entrada_computador_alterada` | O vínculo mudou entre a conferência inicial e a captura. |
| `entrada_computador_trocada_na_captura` | A captura abriu outro índice, nome ou API. |

## Critérios de aceite

- Pela CLI sobre documento temporário: definir, consultar em novo processo e remover.
- Recusar pessoa ausente ou inativa, via ocupada, faixa inválida e revisão vencida, com o documento inalterado.
- Com descoberta simulada, mostrar `disponivel`, `ausente`, `ambiguo`, `via_indisponivel` e `nao_verificado`.
- Consultar sem Python e ler um documento anterior ao contrato sem alterá-lo.
- Somente o terminal local executa as operações.
- `ENTRADA-COMPUTADOR-COMISSIONAMENTO`: `retorno comissionar-voz` sem as duas opções captura na entrada do vínculo, com as mesmas recusas antes da captura e sem conectar a mesa; com as duas, nada muda. Autorizações, revisão da conexão, limites e restauração do comissionamento são os mesmos.
- `ENTRADA-COMPUTADOR-VOZ`: `retorno testar-voz` sem as duas opções captura no dispositivo, na API e na via do vínculo e atribui o pedido à pessoa do vínculo; cada recusa da [tabela](#uso-pela-voz) não chama o Jev e, exceto a troca detectada na captura, não captura.
