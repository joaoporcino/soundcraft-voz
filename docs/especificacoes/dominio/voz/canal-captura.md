---
nome: "Canal de captura de áudio"
resumo: "Contrato proposto de canal de captura de áudio para captura de áudio."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["origem-voz.md", "../mesa/canal.md", "https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia"]
---
## Situação atual

- Estado: Modelo proposto; não implementado como contrato geral.
- Integração: Relacionado à [origem de voz](origem-voz.md); não comprova captura USB multicanal ou recepção remota no código atual.
- Validação: Decisões discutidas e fontes consultadas; sem teste de hardware, áudio, rede ou driver.

# Canal de captura de áudio

Uma entrada pode disponibilizar um ou vários canais de captura. Este canal é uma **via recebida pelo computador**, distinta do canal de processamento da mesa. Para USB DAW, uma associação ao canal da mesa depende do equipamento, roteamento, interface, driver e configuração observados; não deduzir por número ou nome.

Múltiplos canais podem estar disponíveis. A [origem de captura de voz](origem-voz.md) pertence ao evento; no escopo inicial, um microfone habilitado para comandos aponta para uso de equipamento atribuído a um único participante. A [origem por microfone da mesa](origem-microfone-mesa.md) referencia este canal; a origem e o canal não pertencem à pessoa, e um canal recebido não prova quem está falando. Comandos por microfone compartilhado estão fora do escopo inicial.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.canal_captura",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/canal-captura.md",
  "campos": [
    {
      "nome": "entrada",
      "tipo": "referencia a modelo.entrada_audio_sistema",
      "restricoes": "origem a que a via pertence; identificacao e obrigatoriedade pendentes; Classificação: referência à entrada de áudio descoberta; fonte: provider/driver; observação transitória, redescobrir e resolver após reinício/reconexão; identidade estável do dispositivo ainda pendente."
    },
    {
      "nome": "identificador",
      "tipo": "identificador",
      "restricoes": "identidade ou indice fornecido pela origem e driver; base numerica, estabilidade e obrigatoriedade pendentes; Classificação: dado observado da origem/provider, não cadastro da mesa; fonte: descoberta/driver; transitório, redescobrir após reconexão; estabilidade e cache pendentes."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome de exibicao quando disponivel; nao comprova mapeamento; Classificação: dado observado da origem/provider, não cadastro da mesa; fonte: descoberta/driver; transitório, redescobrir após reconexão; estabilidade e cache pendentes."
    },
    {
      "nome": "canalMesa",
      "tipo": "referencia a modelo.canal",
      "restricoes": "canal da mesa associado quando aplicavel e confirmado; cardinalidade e presenca pendentes; Classificação: mapeamento explícito entre captura e canal da mesa; fonte: configuração validada com evidência de roteamento, não seleção de evento nem driver isolado; decisão proposta: reter vínculo entre sessões; mecanismo/esquema e identidade estável pendentes; após reconexão, redescobrir hardware e revalidar o mapeamento, sem inferir por nome/índice."
    }
  ],
  "referencias_entidades": [
    "modelo.entrada_audio_sistema",
    "modelo.canal"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo proposto nao implementado; formato executavel, identificacao, persistencia, autenticacao, transporte e parametros dependem de definicao e validacao. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos e restrições

| Campo | Tipo | Regra |
| --- | --- | --- |
| `entrada` | referencia a modelo.entrada_audio_sistema | origem a que a via pertence; identificacao e obrigatoriedade pendentes |
| `identificador` | identificador | identidade ou indice fornecido pela origem e driver; base numerica, estabilidade e obrigatoriedade pendentes |
| `nome` | texto | nome de exibicao quando disponivel; nao comprova mapeamento |
| `canalMesa` | referencia a modelo.canal | canal da mesa associado quando aplicavel e confirmado; cardinalidade e presenca pendentes |

## Limites

O [contrato de captura](../../integracoes/capturador-audio.md) define requisitos propostos para formatos, inicialização, cancelamento e falhas; assinatura executável, sincronização, mecanismo de persistência e comportamento real ainda exigem definição ou testes. Um dispositivo indisponível ou vínculo desconhecido não deve ser interpretado como uma entrada silenciosa ou pessoa identificada. A retenção proposta do vínculo não torna persistente o estado detectado pelo driver.

## Ciclo de vida comum

Decisão proposta: reter associações configuradas entre sessões; mecanismo e esquema de persistência não estão implementados. Identificador/nome/canais descobertos pelo provider são observações transitórias, devem ser redescobertos após reinício/reconexão e não ganham valor padrão. O vínculo ao canal da mesa requer evidência de roteamento e revalidação; se não puder ser resolvido, permanece desconhecido.

## Métodos de domínio

Nenhum método próprio independente de CRUD foi definido nesta revisão. A associação com o canal de mesa é um campo; não há comportamento próprio decidido além da consulta cadastral. Não há implementação ou exposição decorrente deste registro.

Propostas de confirmação ou invalidação de associação dependem de identidade estável, evidências de roteamento e driver e regras de alteração que ainda não foram definidas. O capturador é responsável pela interação com a fonte; este objeto não inicia captura nem autentica pessoas.
