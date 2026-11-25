---
nome: "Entrada de áudio do sistema"
resumo: "Contrato proposto de entrada de áudio do sistema para captura de áudio."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["origem-voz.md", "../mesa/canal.md", "https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia"]
---
## Situação atual

- Estado: Modelo proposto; não implementado como contrato geral.
- Integração: Relacionado à [origem de voz](origem-voz.md); não comprova captura USB multicanal ou recepção remota no código atual.
- Validação: Decisões discutidas e fontes consultadas; sem teste de hardware, áudio, rede ou driver.

# Entrada de áudio do sistema

Representa uma origem de áudio disponível para o sistema. Pode ser um microfone conectado ao computador, uma interface USB que expõe várias vias ou um fluxo enviado por celular/tablet. `local` e `remoto` são classificações propostas de origem; não fixam protocolo nem exigem que um dispositivo remoto esteja na mesma rede.

Para captura em navegador, `getUserMedia` exige permissão do usuário e contexto seguro conforme o navegador; rede remota também requer autenticação, transporte protegido e configuração apropriada. [MDN: captura de mídia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). WebRTC ou outra tecnologia permanecem opções, não decisões nem funcionalidades implementadas. Não armazenar credenciais como nomes de fonte. Um provider de captura é distinto do adapter de controle da mesa.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.entrada_audio_sistema",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/entrada-audio.md",
  "campos": [
    {
      "nome": "identificador",
      "tipo": "identificador",
      "restricoes": "identidade local ou informada pelo provider; formato, estabilidade e obrigatoriedade pendentes"
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome de exibicao quando conhecido; nao identifica unicamente dispositivo ou pessoa"
    },
    {
      "nome": "tipo",
      "tipo": "texto",
      "restricoes": "classificacao proposta local ou remoto; USB e rede sao propriedades da origem concreta, nao tipos de pessoa"
    },
    {
      "nome": "canais",
      "tipo": "colecao de referencias a modelo.canal_captura",
      "restricoes": "vias de audio disponibilizadas ou configuradas; quantidade e cardinalidade dependem da origem"
    },
    {
      "nome": "equipamento",
      "tipo": "referencia a modelo.equipamento",
      "restricoes": "quando houver equipamento cadastrado e vinculo conhecido; nao obrigatorio para todo fluxo"
    },
    {
      "nome": "provider",
      "tipo": "referencia a contrato de captura",
      "restricoes": "identifica integracao que abre entrada ou recebe fluxo; identificacao, capacidade e configuracao pendentes"
    }
  ],
  "referencias_entidades": [
    "modelo.canal_captura",
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "localizarCanal",
      "estado": "proposto_incompleto",
      "entrada": "identificador de canal de captura",
      "saida": "canal da entrada ou ausência",
      "regras": "Usa somente canais associados à entrada; estabilidade de identificador depende da origem e permanece pendente."
    }
  ],
  "limitacoes": "Modelo proposto nao implementado; formato executavel, identificacao, persistencia, autenticacao, transporte e parametros dependem de definicao e validacao. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos e restrições

| Campo | Tipo | Regra |
| --- | --- | --- |
| `identificador` | identificador | identidade local ou informada pelo provider; formato, estabilidade e obrigatoriedade pendentes |
| `nome` | texto | nome de exibicao quando conhecido; nao identifica unicamente dispositivo ou pessoa |
| `tipo` | texto | classificacao proposta local ou remoto; USB e rede sao propriedades da origem concreta, nao tipos de pessoa |
| `canais` | colecao de referencias a modelo.canal_captura | vias de audio disponibilizadas ou configuradas; quantidade e cardinalidade dependem da origem |
| `equipamento` | referencia a modelo.equipamento | quando houver equipamento cadastrado e vinculo conhecido; nao obrigatorio para todo fluxo |
| `provider` | referencia a contrato de captura | identifica integracao que abre entrada ou recebe fluxo; identificacao, capacidade e configuracao pendentes |

## Limites

Operações, inicialização, cancelamento, formatos de áudio, sincronização, persistência, detecção de mudanças e tratamento de falhas ainda exigem especificação e testes. Um dispositivo indisponível ou vínculo desconhecido não deve ser interpretado como uma entrada silenciosa ou pessoa identificada.


O dispositivo ou fluxo descrito aqui pode ser reutilizado; a [origem configurada de voz](origem-voz.md) se relaciona ao evento. No recorte inicial por microfone, o participante é resolvido pelo uso de equipamento atribuído no evento, sem fazer da pessoa proprietária da entrada. O cadastro não habilita automaticamente comandos e a atribuição não prova quem falou.


A [interface de captura](../../integracoes/capturador-audio.md) define o componente que obtém áudio. A entrada descrita aqui é dado de domínio, não a interface executável do capturador.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
