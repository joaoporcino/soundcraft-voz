---
nome: "Interface de captura de áudio"
resumo: "Contrato proposto de capturador para fontes de áudio locais e remotas."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../dominio/voz/entrada-audio.md", "../dominio/voz/canal-captura.md", "../dominio/voz/origem-voz.md"]
---
## Situação atual

- Estado: Interface proposta; não há comprovação de implementação por providers locais e remotos.
- Integração: Contrato de integração separado das entidades [entrada](../dominio/voz/entrada-audio.md) e [canal](../dominio/voz/canal-captura.md).
- Validação: Revisão documental; sem testes de driver, USB, navegador ou rede.

# Interface de captura de áudio

`CapturadorDeAudio` é uma interface proposta que permite ao sistema receber áudio de implementações locais ou remotas sem depender de uma biblioteca ou protocolo concreto. Não é a entrada cadastrada, não identifica a pessoa que fala e não é o adapter de controle de comandos da mesa.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.interface_captura_audio",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/capturador-audio.md",
  "campos": [
    {
      "nome": "capacidades",
      "tipo": "contrato de capacidades",
      "restricoes": "consulta de entradas, canais, formatos e disponibilidade quando suportada; estrutura e fonte pendentes"
    }
  ],
  "referencias_entidades": [
    "modelo.entrada_audio_sistema",
    "modelo.canal_captura"
  ],
  "operacoes": [
    {
      "nome": "listarEntradas",
      "descricao": "descobrir entradas e capacidades quando a implementacao oferece descoberta; assinatura e resultado pendentes"
    },
    {
      "nome": "iniciarCaptura",
      "descricao": "iniciar captura de uma entrada e canais configurados; entrega, formato e comportamento pendentes"
    },
    {
      "nome": "encerrarCaptura",
      "descricao": "encerrar captura e liberar recursos; idempotencia e assinatura pendentes"
    }
  ],
  "limitacoes": "Interface proposta nao implementada; tipos executaveis, rede, autorizacao, multiplos canais, formatos, inicializacao, erros e cancelamento pendentes."
}
```

## Implementações previstas

- **Capturador local:** pode usar um backend do sistema operacional para microfones e interfaces USB; um mesmo backend pode suportar dispositivos de tipos diferentes. A disponibilidade efetiva de captura multicanal e os drivers precisam de validação.
- **Capturador remoto:** pode receber um fluxo de celular ou tablet pela rede. Protocolo, autenticação, autorização, segurança e descoberta permanecem pendentes.

As duas implementações são propostas: a existência de um worker atual de voz não prova que implementem esta interface. Seus métodos, tipos de fluxo ou blocos, formatos, timestamps, múltiplos canais, entrega, encerramento, concorrência, reconexão, timeout, cancelamento e tratamento de falhas precisam ser especificados antes de implementar. Descoberta pode não existir em todas as fontes; não presumir nomes, IDs, estado ou autorização a partir dela. A captura pertence à origem configurada de um evento, conforme [origem de voz](../dominio/voz/origem-voz.md); não confundir pertencimento com exclusividade física do dispositivo.
