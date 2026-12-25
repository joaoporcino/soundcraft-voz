---
nome: "Passos da instalação"
resumo: "Consultar e executar a preparação local por etapa."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../../../interfaces/instalador.md", "../../../integracoes/adapters/parakeet.md"]
---
## Situação atual

- Entregas: INSTALADOR

# Passos da instalação

Código [passos-instalacao.js](../../../../../src/aplicacao/casos-de-uso/instalacao/passos-instalacao.js).

## Objetivo

Preparar a instalação JSON existente e retomar a partir do estado observado.

## Entrada

O [instalador](../../../../../src/composicao/instalador.js) recebe a fronteira local do terminal, a raiz do projeto e LOCALAPPDATA. Injeta a leitura de mesa, os [programas](../../../../../src/integracoes/adapters/instalacao-programas.js) e os [arquivos](../../../../../src/integracoes/adapters/instalacao-modelo.js). Cada passo expõe `consultar()` e `executar(dados)`. A execução do modelo aceita `progresso({ arquivo, bytes, total })`.

## Fluxo

1. Programas verifica Node a partir de 22.13.0 e Python 3.12 pela `.venv` do projeto ou pelo lançador `py -3.12`. A instalação dos executáveis é manual.
2. Node verifica a árvore instalada e a marca do lockfile. Se faltar, executa npm ci e registra a marca após sucesso.
3. Python cria a .venv do projeto se ausente e confere as versões fixadas nos requirements de captura e Parakeet. Instala pelo pip da .venv quando necessário. Ambiente incompatível exige correção manual.
4. Modelo verifica os cinco arquivos da [revisão fixada](../../../integracoes/adapters/parakeet.md) em `%LOCALAPPDATA%\soundcraft\modelos\parakeet-tdt-v3-ptbr-int8`, conforme a pasta declarada na ficha. Exige os tamanhos em bytes de encoder (654315598), decoder_joint (18309430), nemo128 (139764), vocabulário (93939) e configuração (91). Os três arquivos ONNX exigem também SHA-256. Reutiliza arquivos válidos sem download. A retomada usa Range e confere o início e o total de Content-Range. Resposta integral reinicia o parcial. Interrupção conserva o parcial. Conteúdo inválido completo é descartado. Só promove arquivo conferido. Após verificar o conjunto e o Python, define os dois caminhos juntos com a revisão consultada. Se algum caminho preenchido divergir, retorna `falta` com “O serviço de voz usa outros caminhos. Enter troca pelos do instalador; P mantém.”. Só substitui com `trocarCaminhos: true` e a revisão do serviço exibida. Caminhos ausentes são preenchidos normalmente.
5. Mesa consulta as mesas ativas. Sem nenhuma, consulta e execução ficam em `falta` e orientam a cadastrar a mesa. A execução exige `mesa`, `endereco` e `revisao` da conexão exibida ou devolvida pelo formulário. Antes de ler a rede, compara os três com o cadastro ativo. Se faltar ou divergir algum dado, retorna `falhou` com “A conexão mudou. Confira o endereço e tente de novo.” sem leitura. Só o formulário grava a conexão. A confirmação vale na sessão para a mesma revisão. A reabertura exige novo teste explícito.
6. Provedor consulta a credencial e os limites do Jev. A execução aceita os campos de interpretação e usa a operação do serviço de voz. A credencial segue pela chamada privada da fronteira. O assistente usa os formulários do catálogo com a revisão da consulta e executa os testes dos passos sobre os valores salvos.
7. Microfones lista entradas sem abrir fluxo, apenas na execução. Uma entrada identificável e sem ambiguidade basta. A confirmação vale na sessão.

## Autorização

Cada `executar` exige confirmação de administrador local por `porta.autorizarInstalacao()` antes de consultar ou agir. Sem autorização, retorna `falhou` com “Acesso negado.” sem acesso a processo, rede, disco ou cofre. Consultas e alterações passam pela fronteira autorizada do catálogo. A execução explícita autoriza apenas o passo escolhido. O cadastro conserva os outros campos e a revisão protege contra alteração concorrente.

## Resultado e falhas

Cada resposta traz estado `pronto`, `falta` ou `falhou` e motivo. As consultas de tela usam `carregamentoDeTela: true` conforme CAL-16. A consulta evita downloads, instalações e acesso aos dispositivos. Repetir um passo pronto evita efeitos. Falhas de processo, rede, validação ou gravação permitem nova tentativa explícita. A mensagem omite detalhes do driver. Um conflito exige nova consulta.

## Casos de uso usados

Consulta limitada da mesa, listagem de entradas do computador e consulta da credencial do Jev pela composição e pelo catálogo.

## Critérios de aceite

- INSTALADOR-FICHAS. Uma ficha por tipo, com campos do catálogo e requisitos fixados.
- INSTALADOR-PASSOS. Consultas sem efeitos, execução isolada, repetição sem escrita, recusa sem efeitos em cada passo e leitura exclusiva da conexão exibida.
- INSTALADOR-MODELO. Retomada por byte, conferência antes de publicar e reuso sem download, gravação após validação e troca de caminhos divergentes só com consentimento.
