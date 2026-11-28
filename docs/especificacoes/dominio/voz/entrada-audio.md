---
nome: "Entrada de áudio do sistema"
resumo: "Contrato proposto de entrada de áudio do sistema para captura de áudio."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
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
      "restricoes": "identidade local ou informada pelo provider; formato, estabilidade e obrigatoriedade pendentes; Classificação: dado observado da origem/provider, não cadastro da mesa; fonte: descoberta/driver; transitório, redescobrir após reconexão; estabilidade e cache pendentes."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome de exibicao quando conhecido; nao identifica unicamente dispositivo ou pessoa; Classificação: dado observado da origem/provider, não cadastro da mesa; fonte: descoberta/driver; transitório, redescobrir após reconexão; estabilidade e cache pendentes."
    },
    {
      "nome": "tipo",
      "tipo": "texto",
      "restricoes": "classificacao proposta local ou remoto; USB e rede sao propriedades da origem concreta, nao tipos de pessoa; Classificação: atributo de classificação da origem, não identidade de hardware; fonte: declaração/configuração da origem e provider quando disponível; valor e regra de atualização pendentes."
    },
    {
      "nome": "canais",
      "tipo": "colecao de referencias a modelo.canal_captura",
      "restricoes": "vias de audio disponibilizadas ou configuradas; quantidade e cardinalidade dependem da origem; Classificação: dado observado da origem/provider, não cadastro da mesa; fonte: descoberta/driver; transitório, redescobrir após reconexão; estabilidade e cache pendentes."
    },
    {
      "nome": "equipamento",
      "tipo": "referencia a modelo.equipamento",
      "restricoes": "quando houver equipamento cadastrado e vinculo conhecido; nao obrigatorio para todo fluxo; Classificação: vínculo explícito opcional da origem ao equipamento cadastrado; fonte: configuração confirmada pelo operador, não descoberta do driver; decisão proposta: reter a associação entre sessões; mecanismo/esquema e identidade pendentes; revalidar quando a origem/hardware mudar."
    },
    {
      "nome": "provider",
      "tipo": "referencia a contrato de captura",
      "restricoes": "identifica integracao que abre entrada ou recebe fluxo; identificacao, capacidade e configuracao pendentes; Classificação: escolha/configuração da integração; fonte: configuração explícita do provider; decisão proposta: reter a escolha entre sessões, mecanismo/esquema não implementados; disponibilidade/capacidades atuais são observadas do provider e redescobertas após reconexão."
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

O [contrato de captura](../../integracoes/capturador-audio.md) define requisitos propostos para descoberta, formatos, inicialização, cancelamento e falhas; assinatura executável, sincronização, persistência e comportamento real ainda exigem definição ou testes. Um dispositivo indisponível ou vínculo desconhecido não deve ser interpretado como uma entrada silenciosa ou pessoa identificada.


O dispositivo ou fluxo descrito aqui pode ser reutilizado; a [origem configurada de voz](origem-voz.md) se relaciona ao evento. No recorte inicial por microfone, o participante é resolvido pelo uso de equipamento atribuído no evento, sem fazer da pessoa proprietária da entrada. O cadastro não habilita automaticamente comandos e a atribuição não prova quem falou.


A [interface de captura](../../integracoes/capturador-audio.md) define o componente que obtém áudio. A entrada descrita aqui é dado de domínio, não a interface executável do capturador.

## Ciclo de vida comum

Decisão proposta: reter associações explicitamente configuradas entre sessões; mecanismo e esquema de persistência não estão implementados. Identificadores, nomes, tipos e canais informados pelo provider/driver são observações transitórias, a redescobrir após reinício/reconexão; não recebem valor padrão. Ausência de observação permanece desconhecida e não habilita comandos. Na origem por microfone aplica-se a atribuição persistida sem autenticar o falante; autoria real e consentimento não são comprovados por esse vínculo.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
