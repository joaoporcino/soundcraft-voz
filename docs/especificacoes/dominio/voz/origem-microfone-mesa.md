---
nome: "Origem de comando por microfone da mesa"
resumo: "A voz que chega pelo USB da mesa segue quem usa o microfone no evento atual, sem vínculo fixo com a pessoa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["origem-voz.md", "entrada-usb-mesa.md", "vinculo-entrada-computador.md", "canal-captura.md", "../eventos/uso-equipamento-evento.md", "../mesa/roteamento-mesa.md"]
---
## Situação atual

- Entregas: VOZ-ORIGEM

# Origem de comando por microfone da mesa

**Decisão do usuário (24/12/2026, "Seguir o microfone"):** nas entradas que chegam pelo USB da mesa, quem fala é a pessoa que usa aquele microfone no evento atual. O vínculo fixo com a pessoa fica para o que não passa pela mesa, como o microfone do notebook e os headsets.

## Origens do momento

A origem é calculada pelos cadastros a cada uso. Nada dela é gravado.

1. O [USB da mesa](entrada-usb-mesa.md) diz o dispositivo.
2. Cada equipamento ativo cujo tipo começa com `microfone` e que tem [entrada física resolvida](entrada-usb-mesa.md#da-entrada-física-à-via) tem uma via.
3. A pessoa da via é a do [uso individual](../eventos/uso-equipamento-evento.md) daquele microfone no evento atual, inclusive no [evento padrão](../acesso/gestao-acesso.md#evento-padrão-sem-evento-definido).

| Situação do microfone | Efeito |
| --- | --- |
| Dois ou mais microfones na mesma via do dispositivo, ou um microfone e um vínculo fixo na mesma via | Todos ficam com `via_repetida`, sem pessoa. A via fica fechada |
| Uma pessoa ativa o usa no evento | A via comanda como ela |
| Ninguém o usa, ou o uso é coletivo | A via não comanda (`sem_pessoa`) |
| Duas ou mais pessoas o usam | A via não comanda (`pessoa_ambigua`) |
| Sem entrada física resolvida | Não há via (`entrada_fisica_nao_definida`) |

- Instrumento ligado à mesa não é origem de voz.
- A colisão tem precedência sobre o uso no evento e sobre a substituição do vínculo fixo. A CLI, a TUI e o anúncio do residente mostram a situação de cada origem. Na montagem da captura, cada par de dispositivo descoberto e via admite uma única identidade. Trecho de via sem pessoa é descartado antes da transcrição.
- A pessoa é resolvida no início de cada trecho e conferida de novo antes da transcrição, da interpretação e do efeito. Trocar o uso, o evento ou o vínculo no meio invalida o trecho. A mudança vale do trecho seguinte em diante, sem reiniciar o serviço.
- Microfone cadastrado, ou com entrada alterada, depois do início só é escutado ao reiniciar o serviço. A consulta mostra a diferença.
- A mesma pessoa pode ter o microfone do evento e uma entrada fixa. As duas são escutadas.
- Com o USB da mesa cadastrado, um [vínculo fixo](vinculo-entrada-computador.md) no mesmo dispositivo deixa de valer, continua gravado e aparece como `substituido_pelo_microfone`. Definir outro nele é recusado com `dispositivo_da_mesa`. Sem o USB cadastrado, nada muda para os vínculos existentes.
- Com `--config`, a pessoa do microfone deve constar no piloto. A via e o canal da mesa declarados devem conferir com a origem, como no vínculo fixo. O canal vem do vínculo de entrada ou da rota única do patch confirmado. Pessoa ausente (`pessoa_fora_do_piloto`) ou divergência (`entrada_computador_divergente_do_piloto`) descarta a via antes da transcrição, inclusive após troca de usuário.
- A origem diz quem fala. O que a pessoa pode vem só da [ACL](../acesso/gestao-acesso.md#alcance). Quem troca o uso de um microfone muda de quem são os acessos daquela via; a trava para isso está na PU-35.

### Critérios de aceite

- `ORIGEM-SEGUE-MICROFONE`: com a mesa simulada, o mesmo microfone comanda como a pessoa que o usa no evento atual; trocar o uso ou o evento muda a pessoa no trecho seguinte, sem reiniciar; o que estava em andamento com a pessoa anterior não produz efeito.
- `ORIGEM-SEM-PESSOA`: via sem pessoa, com uso coletivo ou com duas pessoas não é transcrita nem chega ao intérprete; instrumento não é escutado. Uma via repetida fica fechada para todos, inclusive quando uma das origens é fixa.
- `ORIGEM-FIXA`: notebook e headset continuam pelo vínculo fixo; no dispositivo da mesa o vínculo fixo não vale e o novo é recusado.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.origem_voz_microfone_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/origem-microfone-mesa.md",
  "campos": [
    {
      "nome": "usoEquipamento",
      "tipo": "referencia a modelo.uso_equipamento_evento",
      "restricoes": "necessaria para habilitar comandos; uso do mesmo evento com um participante individual e equipamento do tipo microfone; identidade do uso e nulidade quando desabilitada pendentes; Classificação: vínculo de evento configurado explicitamente; fonte: seleção do usoEquipamento; decisão proposta: reter a referência entre sessões; mecanismo/esquema não implementados; revalidar evento, participante e equipamento antes do uso e invalidar pedidos pendentes após mudança; identidade e recuperação pendentes."
    },
    {
      "nome": "canalCaptura",
      "tipo": "referencia a modelo.canal_captura",
      "restricoes": "necessaria para habilitar comandos; via recebida pelo computador com caminho verificavel ate o microfone; identidade e nulidade quando desabilitada pendentes; Classificação: vínculo configurado explicitamente para o evento; fonte: associação confirmada entre o microfone e um canal descoberto pelo provider/driver, não seleção do evento como fonte do hardware; decisão proposta: reter a referência entre sessões; mecanismo/esquema não implementados; após reinício, redescobrir o canal e revalidar sua identidade/mapeamento; se não puder resolver, manter vínculo desconhecido e impedir processamento de comandos, sem reescrever automaticamente a habilitação cadastrada; identidade estável e recuperação pendentes."
    }
  ],
  "referencias_entidades": [
    "modelo.origem_captura_voz",
    "modelo.uso_equipamento_evento",
    "modelo.canal_captura"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Origem calculada, sem persistencia propria (decisao de 24/12/2026): as referencias saem do uso no evento, do vinculo de entrada e da entrada USB da mesa. Atribuicao nao autentica o falante."
}
```

## Regras e responsabilidades

- O equipamento e o participante são resolvidos em `usoEquipamento`; não são campos duplicados. O uso deve pertencer ao evento indicado pela interface. Uma alteração da atribuição precisa invalidar ou revalidar pedidos ainda pendentes antes da execução; o mecanismo de concorrência permanece pendente.
- O áudio é recebido em `canalCaptura`. Sua associação ao canal da mesa e o caminho até o microfone dependem de mapeamento e evidência verificáveis de roteamento, dispositivo, driver e configuração; não inferir por índices ou nomes. A mesa não é uma cópia de campo aqui. O canal de processamento da mesa e a via de captura do computador são conceitos distintos.
- Para habilitar comandos, os vínculos de uso e captura devem ser inequívocos, atuais e verificáveis, com participante individual. Microfone coletivo pode existir no evento, mas comandos por ele estão fora do recorte inicial. A origem desabilitada não autoriza comandos; o tratamento de campos ausentes na configuração desabilitada ainda precisa ser definido.
- Atribuir um microfone a alguém não comprova quem fala. Por decisão do usuário, o executor resolve o ator a partir da última atribuição persistida sem autenticar o falante; depois verifica ACL, confirmação e revisão segundo suas políticas. Nenhum valor da LLM ou habilitação do vínculo concede acesso por si só.

A origem não prova que o sinal esteja chegando, que o falante esteja autenticado ou que o comando tenha sido aplicado.

## Ciclo de vida comum

O que persiste são os cadastros de origem: o uso no evento, o vínculo de entrada e o USB da mesa. O dispositivo é descoberto de novo a cada início. O ator para a ACL é a pessoa do uso atual, sem autenticação do falante.
