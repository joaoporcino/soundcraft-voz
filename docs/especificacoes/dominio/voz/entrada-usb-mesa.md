---
nome: "Entrada USB da mesa no computador"
resumo: "Diz qual dispositivo de áudio do computador é o USB da mesa, para que a voz de cada microfone seja encontrada pela entrada dele na mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["origem-microfone-mesa.md", "vinculo-entrada-computador.md", "../instalacao/vinculo-entrada.md", "../../integracoes/capturador-audio.md"]
---
## Situação atual

- Entregas: VOZ-ORIGEM

# Entrada USB da mesa no computador

A Ui24R envia cada entrada física por uma via USB fixa. Basta dizer uma vez qual dispositivo do computador é o USB da mesa. A via de cada microfone sai da entrada física dele, sem outro cadastro.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.entrada_usb_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/entrada-usb-mesa.md",
  "campos": [
    {"nome": "mesa", "tipo": "referencia a modelo.equipamento", "restricoes": "obrigatoria; mesa ativa do documento da instalacao; um unico registro"},
    {"nome": "dispositivo", "tipo": "texto", "restricoes": "obrigatorio; nome observado na descoberta, sem o indice"},
    {"nome": "api", "tipo": "texto", "restricoes": "obrigatoria; API de audio observada, como ASIO"}
  ],
  "referencias_entidades": ["modelo.equipamento", "modelo.entrada_audio_sistema"]
}
```

Os vínculos de `fontesNoMixer` pertencem à mesa do documento da instalação. Definir o USB de outra mesa ativa retorna `mesa_sem_vinculos` sem gravar. Um registro antigo de outra mesa fica disponível para remoção e não resolve origens.

O registro fica no documento da instalação, em `entradaUsbMesa`, sob a mesma `revisaoEntradasComputador` dos [vínculos de pessoa](vinculo-entrada-computador.md). É opcional: documento anterior continua válido. A identidade do dispositivo e a `situacao` seguem as [mesmas regras](vinculo-entrada-computador.md#identidade-do-dispositivo).

## Da entrada física à via

- Na Ui24R, a via é a entrada física mais 10. A fonte é o [manual](../../integracoes/capturador-audio.md#referências-para-ui24r). O T2 de 06/12/2026 mediu as entradas 19 e 20 nas vias 29 e 30; as demais ainda não foram medidas.
- O número é uma capacidade do modelo da mesa. Mesa sem capacidade conhecida não resolve via.
- A entrada física vem do [vínculo de entrada](../instalacao/vinculo-entrada.md) do microfone. Sem ela, vale a origem da rota do patch confirmado, quando o canal informado tem uma só. O número do canal nunca é usado como entrada física.

## Operações

Mesmo acesso, recusas e trava dos [vínculos de pessoa](vinculo-entrada-computador.md#operações). Não são expostas à voz.

| Operação | CLI | Parâmetros | Sucesso |
| --- | --- | --- | --- |
| `entrada_usb_mesa_consultar` | `audio entrada-usb-mesa consultar` | nenhum | `lido`, com o registro, a `situacao`, a revisão e as [origens de voz](origem-microfone-mesa.md#origens-do-momento) |
| `entrada_usb_mesa_definir` | `audio entrada-usb-mesa definir` | `mesa`, `dispositivo`, `api`, `revisao` | `vinculo_salvo` ou `inalterado` |
| `entrada_usb_mesa_remover` | `audio entrada-usb-mesa remover` | `mesa`, `revisao` | `vinculo_removido` |

## Critérios de aceite

- `USB-MESA-CADASTRO`: definir, consultar em novo processo e remover pela CLI e pela TUI; recusar mesa ausente, inativa ou equipamento que não é mesa e revisão vencida, sem gravar; documento anterior abre sem alteração. Outra mesa ativa recebe `mesa_sem_vinculos` sem gravação e o USB antigo dessa mesa não resolve origem.
- `USB-MESA-VIA`: a via sai da entrada física ou da rota única do patch confirmado; canal sem entrada conhecida, rota ambígua e modelo sem capacidade não resolvem via.
