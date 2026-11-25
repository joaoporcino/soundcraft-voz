---
nome: "Harness comum de interpretação"
resumo: "Adotar um orquestrador do Soundcraft com portas e adaptadores: um harness comum reúne contexto, chama o provedor selecionado e recebe propostas em contrato comum; serviços locais conservam validação,"
status: "nao_avaliado"
ultima_alteracao: "2026-11-23"
links_referencia: []
---
## Situação atual

- Estado: Padrão arquitetural definido; implementação e contratos detalhados pendentes.
- Integração: Previsto para os provedores selecionáveis e os serviços locais existentes; não substitui automaticamente os fluxos atuais.
- Validação: Decisão documental; nenhuma validação de provedor real ou mesa física nesta revisão.

# Harness comum de interpretação

## Objetivo e fronteiras

Adotar um orquestrador do Soundcraft com portas e adaptadores: um harness comum reúne contexto, chama o provedor selecionado e recebe propostas em contrato comum; serviços locais conservam validação, autorização, confirmação e execução. Jev, Gemini, OpenAI e Anthropic são adaptadores, sem escolha automática ou fallback implícito. Não é exigido framework externo. Voz produz uma transcrição por pedido; texto pode usar a mesma entrada.

O harness não autoriza operações, não transforma saída em shell e não presume que o envio à mesa comprove efeito físico. Operações administrativas, backup, restauração e configurações sensíveis seguem contratos e proteções próprios. Holyrics está fora deste escopo.

## Contratos a definir antes de implementar

- Catálogo versionado de operações efetivamente implementadas: identificador, descrição, parâmetros e tipos por comando, referências, efeitos, capacidades, permissões, confirmação e revisão; exemplos ou ideias não comprovam disponibilidade.
- Proposta independente de provedor: lista ordenada de ações discriminadas por comando, parâmetros tipados, dados ausentes ou ambíguos e esclarecimentos; definir limites, versionamento e representação de falhas. Referências devem ser opções verificáveis ou resolvidas localmente; nunca inventar IDs, quantidades ou revisões.
- Contexto: preparar para envio, mediante consentimento e política de privacidade, o catálogo completo de comandos disponibilizados e o retrato operacional da sessão, com entradas, saídas, nomes, cores e vínculos conhecidos. Definir tratamento do IP, retenção, orçamento, limites e eventual cache. Cadastro e estado físico podem mudar: revalidar antes de executar; contexto em cache não é prova de estado atual.
- Porta de interpretação: solicitar proposta, declarar capacidades e limites por adaptador e normalizar erros, cancelamento e indisponibilidade. Não presumir que todos os provedores suportam as mesmas modalidades, lote, saída ou cache.
- Fila: definir revisão, confirmação e cancelamento por operação, parada em erro, resultados parciais e comportamento concorrente; ações concluídas não são automaticamente desfeitas e mesa e banco não formam transação única.

Preferir uma chamada para uma transcrição e múltiplas ações quando o provedor e os testes sustentarem associação correta entre ordem, ações e parâmetros. Se impossível ou ambíguo, esclarecer ou usar etapas adicionais dentro dos limites e consentimento aplicáveis, sem repetir operações. Não garantir uma chamada para todos os comandos.

## Modelo proposto de contexto JSON

O modelo separa **cadastro declarado**, **observação da mesa**, **capacidades** e **catálogo**. As referências são tipadas e apontam para entidades únicas no mesmo retrato; o consumidor deve recusar referências quebradas ou inconsistentes. Números, nomes, horários e IDs a seguir são fictícios. É uma proposta, não um esquema implementado ou um retrato de equipamento real.

```json
{
  "versao_esquema": "1",
  "pedido": {
    "texto": "silencie o canal 3",
    "origem": "whisper",
    "entrada_voz_id": null
  },
  "retrato": {
    "id": "retrato-exemplo",
    "gerado_em": "2026-11-21T12:00:00Z",
    "sessao_ativa_id": 1,
    "completude": "exemplo_parcial"
  },
  "cadastro": {
    "sessoes": [
      { "id": 1, "nome": "Ensaio" }
    ],
    "pessoas": [
      { "id": 10, "nome": "Ana" }
    ],
    "equipamentos": [
      { "id": 20, "nome": "Microfone", "tipo": "microfone", "cor": "azul" }
    ],
    "dispositivos_fisicos": [
      { "id": 30, "nome": "Mesa", "tipo": "mesa" }
    ],
    "vinculos_fonte": [
      {
        "id": 40,
        "sessao_id": 1,
        "pessoa_id": 10,
        "equipamento_id": 20,
        "canal_declarado": 3,
        "estado": "confirmado"
      }
    ],
    "entradas_fonte": [
      {
        "sessao_id": 1,
        "entrada_id": "entrada-exemplo",
        "vinculo_fonte_id": 40
      }
    ],
    "retornos": [
      { "id": 50, "sessao_id": 1, "aux": 2 }
    ],
    "vinculos_retorno": [
      { "id": 60, "sessao_id": 1, "pessoa_id": 10, "retorno_id": 50, "estado": "confirmado" }
    ],
    "pontos_fisicos": [
      { "id": 70, "tipo": "channel", "rotulo": "Canal 3", "dispositivo_id": 30, "canal": 3 },
      { "id": 71, "tipo": "monitor_return", "rotulo": "Retorno AUX 2", "retorno_id": 50 }
    ],
    "ligacoes": []
  },
  "observacao_mesa": {
    "dispositivo_id": 30,
    "conexao": "conectada",
    "origem": "conexao_atual",
    "controles": [
      {
        "alvo": { "tipo": "canal_entrada", "numero": 3 },
        "propriedade": "mute",
        "valor": false,
        "observado_em": "2026-11-21T11:59:59Z"
      },
      {
        "alvo": { "tipo": "canal_entrada", "numero": 3 },
        "propriedade": "fader_linear",
        "valor": 0.5,
        "unidade": "linear_0_a_1",
        "observado_em": "2026-11-21T11:59:59Z"
      }
    ]
  },
  "capacidades": {
    "observacoes_suportadas": ["mute_canal", "fader_linear_canal"],
    "observacoes_nao_incluidas": "desconhecidas"
  },
  "catalogo": {
    "versao": "exemplo",
    "comandos": [
      {
        "id": "silenciar_canal",
        "descricao": "Silenciar um canal de entrada.",
        "efeito": "mesa",
        "parametros": [
          { "nome": "canal", "tipo": "inteiro", "minimo": 1, "maximo": 24, "obrigatorio": true }
        ],
        "confirmacao": "conforme_politica_local"
      }
    ],
    "completude": "exemplo_parcial"
  },
  "rede": {
    "ip_mesa": null,
    "compartilhamento_ip": "nao_decidido"
  }
}
```

### Regras de identidade, proveniência e completude

- IDs numéricos de cadastro pertencem à coleção indicada pelo nome do campo; `entrada_id` identifica a entrada de origem, enquanto `canal_declarado` é número de canal. Nenhum ID é derivado de nome ou cor. O exemplo usa o mesmo ID apenas para referir a mesma entidade; vínculos compostos preservam sua chave e estado.
- Vínculo confirmado é um registro confirmado, não evidência de patch, roteamento ou presença física. Uma pessoa pode compartilhar retorno e não se infere qual é o retorno do falante. Nome duplicado, ausência e referências incompatíveis exigem esclarecimento ou recusa.
- Valores observados têm alvo, propriedade, valor, origem de conexão e horário; valor ausente é desconhecido, não zero nem falso. Valores vencidos ou de conexão anterior não devem ser usados. A revisão de fader para confirmação é mantida e revalidada localmente; o snapshot público atual não expõe necessariamente essa revisão. Mute observado e fader linear são os campos acompanhados pelo código atual; nenhum outro controle é presumido.
- `retrato.id`, horário de geração, catálogo versionado, metadados de completude e a associação do dispositivo observado ao cadastro são propostas para o novo contrato, não propriedades comprovadamente implementadas. Sua geração e consistência devem ser especificadas antes do uso. O estado observado pode mudar enquanto os registros são lidos: não presumir snapshot atômico entre mesa e banco.
- O exemplo é parcial apenas para leitura. O produto pretendido montará o catálogo completo de comandos disponibilizados e o retrato operacional autorizado da sessão, incluindo demais entidades e referências necessárias. Completude, paginação, limites e falhas devem ser explícitos; não truncar silenciosamente e tratar dados omitidos como inexistentes.
- A projeção enviada ao provedor pode diferir do retrato interno, respeitando consentimento e política de privacidade. Dados pessoais, nomes e cores previstos para envio exigem decisão sobre retenção e custo. O IP segue pendente de decisão; credenciais, tokens e conteúdo de backup não são enviados. Referências e permissões são revalidadas localmente antes da execução.
- O contrato de resposta será separado e conterá ações ordenadas, parâmetros próprios, dúvidas e falhas. O sistema ainda precisa provar que o Jev consegue associar parâmetros às ações em uma chamada, especialmente para listas de tamanho variável.

## Jev e demais provedores

O adaptador Jev traduz contexto e perguntas para primitivas suportadas e converte respostas em proposta comum. Um `Choice` seleciona uma opção fechada; perguntas independentes não garantem que valores e referências pertençam à ação correta. Avaliar opções explícitas para ausência, negação e ambiguidade, valores livres e numéricos e quantidade variável de ações. A confiança do provedor não substitui validação nem comprova correção. Viabilidade de uma chamada geral, sessão persistente ou cache depende de documentação e testes próprios; não presumir essas capacidades.

Outros adaptadores podem preencher o mesmo contrato por mecanismos diferentes. A troca de provedor preserva contratos de domínio e não reenvia pedidos pendentes. O comportamento atual é parcial: o Jev e o reconhecimento local já participam de fluxos restritos; os demais provedores reais ainda não implementam os contratos de lote existentes. Esta decisão não declara a migração concluída.

## Critérios de aceite

- [ ] Inventariar o código e comparar fluxos existentes, contratos seguros e reaproveitamento; registrar lacunas por comando na matriz.
- [ ] Especificar e testar o catálogo, contexto, proposta discriminada, capacidades, ciclo de vida e política de fila antes da migração.
- [ ] Demonstrar o mesmo contrato com provedores simulados distintos, incluindo ausência de capacidade e troca durante a interpretação, sem fallback automático.
- [ ] Testar por família parâmetros ausentes ou inválidos, ambiguidade, negação, autorização, confirmação, concorrência, falha parcial e cancelamento com banco temporário e mesa simulada.
- [ ] Avaliar extração e associação de múltiplas ações, limites, privacidade, custo e latência; separar simulação de resultados reais.
- [ ] Planejar testes pagos e físicos para acionamento explícito, com operador e evidências; não presumir sucesso físico a partir de envio.
