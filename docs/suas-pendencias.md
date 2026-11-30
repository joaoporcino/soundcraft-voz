---
nome: "Suas pendências"
resumo: "Ações e decisões que dependem do usuário, geradas a partir de docs/estado/estado.json."
status: "em_construcao"
ultima_alteracao: "2026-11-30"
links_referencia: ["estado/estado.json","plano-de-execucao.md"]
---

# Suas pendências

Arquivo gerado por `npm run estado` a partir de [estado.json](estado/estado.json); não editar à mão. Entregas em [plano-de-execucao.md](plano-de-execucao.md).

## Abertas

### Decisões

- [ ] **PU-03 — Política do contexto enviado à LLM.** Decidir se IP da mesa e dados pessoais podem ser enviados, condições de consentimento, retenção e orçamento. Sem decisão, nada disso é enviado. _Bloqueia:_ HARNESS-RETRATO, LLM-PORTA, LLM-PROVEDOR-REAL
- [ ] **PU-04 — Escolher o provedor LLM real.** Escolher provedor e modelo, autenticação, limite de custo no provedor e credenciais para testes reais; decidir se o Jev é candidato. Não enviar chave pelo chat nem ao repositório. _Bloqueia:_ JEV-CHOICE-ACOES, JEV-TRANSPORTE, LLM-PORTA, LLM-PROVEDOR-REAL
- [ ] **PU-05 — Perfis e concessões iniciais.** Detalhar os perfis iniciais e seus acessos a retornos, master, roteamento e configurações (editáveis), a hierarquia de perfis e o acesso administrativo. _Bloqueia:_ ACL-CONCESSOES
- [ ] **PU-07 — Diagnóstico persistente.** Decidir se é necessário, quais dados de voz, transcrição e interpretação seriam guardados, quem acessa e a retenção; não gravar áudio automaticamente. _Bloqueia:_ INSTALADOR, PILOTO-REGISTRO
- [ ] **PU-08 — Falhas na troca de etapa.** Definir a ordem de múltiplos vínculos de mesa e o estado da etapa em falha ou aplicação parcial. _Bloqueia:_ CADASTRO-EVENTOS, PERSIST-EVENTOS

### Testes físicos

- [ ] **PU-01 — Disponibilizar mesa e computador para testes físicos.** Disponibilizar a Ui24R e o computador em rede, fora de apresentação, em canal apropriado, e acompanhar cada teste: modelo e firmware, alvo e valor combinados previamente, leitura inicial e restauração observada por outra conexão. _Bloqueia:_ MESA-CAPACIDADE, SOUNDCRAFT-FADER-CANAL, SOUNDCRAFT-FADER-ENVIO, SOUNDCRAFT-MUTE-CANAL, SOUNDCRAFT-OBSERVACOES, SOUNDCRAFT-PONTOS-ENVIO
- [ ] **PU-09 — Pan de envio em AUX estéreo.** Com a mesa e o operador, escolher canal e saídas sem uso, comparar o pan do AUX com o da master, observar os dois lados e restaurar os estados. _Bloqueia:_ SOUNDCRAFT-PAN
- [ ] **PU-10 — Vínculos estéreo de entrada e saída.** Em momento controlado, verificar quais parâmetros dos vínculos são compartilhados e o que ocorre ao desvincular, registrando configuração inicial e final. _Bloqueia:_ SOUNDCRAFT-ESCOPO-ENVIO, SOUNDCRAFT-TOPOLOGIA
- [ ] **PU-11 — Presets, recall, patch e matriz.** Antes de qualquer ensaio, escolher operação, alvo e valores com o operador e preparar recuperação proporcional ao efeito. _Bloqueia:_ SOUNDCRAFT-FX-PATCH-MATRIZ
- [ ] **PU-12 — Escala do fader.** Conferir com o técnico a conversão provisória de 0 a 100, o limite de -60 a 0 dB e os ajustes absolutos e relativos em canal apropriado. _Bloqueia:_ PILOTO-TRAVAS, SOUNDCRAFT-FADER-CANAL, SOUNDCRAFT-FADER-ENVIO
- [ ] **PU-17 — Visita 1: viabilidade da captura.** Na igreja, sem código novo: T1 (USB com canal mutado), T2 (mapa entrada → canal USB), T3 (mute de canal e retorno pré-fader) e T7 (dois pedais). Usar Audacity ou Reaper e um testador de teclado; seguir as regras de teste da especificação do piloto. _Bloqueia:_ PILOTO-CAPTURA-PEDAL, PILOTO-DIAG-PEDAL, PILOTO-DIAG-USB, PILOTO-MUTE-FALA
- [ ] **PU-19 — Visita 2: controle pela CLI.** Com a fase 2 pronta: T5 (ajuste pelo adapter), T6 (queda de rede) e T10 (travas e desfazer). _Bloqueia:_ PILOTO-TRAVAS
- [ ] **PU-20 — Visita 3: voz com a banda.** Com a fase 3 pronta: T4 (vazamento ao mutar), T11 (watchdog), T8 (acerto e latência com a banda) e T12 (ensaio com um músico). _Bloqueia:_ PILOTO-CAPTURA-PEDAL, PILOTO-MUTE-FALA

### Acesso

- [ ] **PU-18 — Providenciar dois pedais.** Comprar ou emprestar dois pedais de push-to-talk (Bluetooth de virar partitura, MIDI sem fio ou USB que funciona como teclado) para o teste T7. _Bloqueia:_ PILOTO-DIAG-PEDAL

### Informações

- [ ] **PU-02 — Microfone master, dirigente e caminho de voz.** Informar as entradas do microfone master e do dirigente, quem pode mudar entre passagem e culto, e acompanhar a conferência microfone, mesa, driver e canal. _Bloqueia:_ CAPTURA-AUDIO, TRANSCRICAO-PORTA, VOZ-ORIGEM
- [ ] **PU-06 — Credenciais e dados iniciais do instalador.** Definir entradas e tratamento seguro de credenciais do instalador e dados iniciais comprovados por modelo; banco novo vazio, sem migração automática. _Bloqueia:_ INSTALADOR
- [ ] **PU-21 — Músicos, retornos e fontes do piloto.** Informar até dois músicos, o canal do microfone e o AUX de retorno de cada um, as fontes que poderão ajustar com seus nomes falados, e o teto de nível combinado com o técnico. _Bloqueia:_ PILOTO-CONFIG

## Resolvidas

- [x] **PU-13 — Modo após reinício.** Decidido pelo usuário em 2026-11-27; a implementação depende de PERSIST-EVENTOS e APP-COMPOSICAO.
- [x] **PU-14 — Exclusão de vínculos.** Decidido pelo usuário até 2026-11-28 (marcada como concluída em suas-pendencias.md); forma do vazio e transação seguem nos contratos.
- [x] **PU-15 — Listas de papéis e equipamentos da pessoa.** Decidido pelo usuário até 2026-11-28 (marcada como concluída em suas-pendencias.md).
- [x] **PU-16 — Recuperação por interface administrativa.** Decidido pelo usuário até 2026-11-28 (marcada como concluída em suas-pendencias.md); autenticação e procedimento em falha seguem sem contrato.
