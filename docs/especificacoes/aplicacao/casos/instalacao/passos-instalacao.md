---
nome: "Passos da instalação"
resumo: "Consultar e executar a preparação local por etapa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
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

1. Programas verifica Node a partir de 22.13.0 e Python 3.12. A instalação dos executáveis é manual.
2. Node verifica a árvore instalada e a marca do lockfile. Se faltar, executa npm ci e registra a marca após sucesso.
3. Python cria a .venv do projeto se ausente e confere as versões fixadas nos requirements de captura e Parakeet. Instala pelo pip da .venv quando necessário. Ambiente incompatível exige correção manual.
4. Modelo verifica os cinco arquivos da [revisão fixada](../../../integracoes/adapters/parakeet.md) em `%LOCALAPPDATA%\soundcraft\modelos\parakeet-local`. Usa o tamanho declarado para vocabulário e configuração. Para ONNX, a ficha exige SHA-256 e a transferência confere o tamanho informado pelo servidor. Os tamanhos fixos dos três pesos estão pendentes. A retomada usa Range e confere o início e o total de Content-Range. Resposta integral reinicia o parcial. Interrupção conserva o parcial. Conteúdo inválido completo é descartado. Só promove arquivo conferido. Após verificar o conjunto e o Python, define os dois caminhos juntos com a revisão consultada.
5. Mesa consulta as mesas ativas. A execução recebe mesa e endereço quando necessário, salva a mudança pela operação de conexão e testa apenas a leitura do destino cadastrado. A confirmação vale na sessão para a mesma revisão. A reabertura exige novo teste explícito.
6. Provedor consulta a credencial e os limites do Jev. A execução aceita os campos de interpretação e usa a operação do serviço de voz. A credencial segue pela chamada privada da fronteira. O assistente usa os formulários do catálogo com a revisão da consulta e executa os testes dos passos sobre os valores salvos.
7. Microfones lista entradas sem abrir fluxo, apenas na execução. Uma entrada identificável e sem ambiguidade basta. A confirmação vale na sessão.

## Autorização

Uso pelo administrador local. Consultas e alterações passam pela fronteira autorizada do catálogo. A execução explícita autoriza apenas o passo escolhido. O cadastro conserva os outros campos e a revisão protege contra alteração concorrente.

## Resultado e falhas

Cada resposta traz estado `pronto`, `falta` ou `falhou` e motivo. A consulta evita downloads, instalações e acesso aos dispositivos. Repetir um passo pronto evita efeitos. Falhas de processo, rede, validação ou gravação permitem nova tentativa explícita. A mensagem omite detalhes do driver. Um conflito exige nova consulta.

## Casos de uso usados

Consulta limitada da mesa, listagem de entradas do computador e consulta da credencial do Jev pela composição e pelo catálogo.

## Critérios de aceite

- INSTALADOR-FICHAS. Uma ficha por tipo, com campos do catálogo e requisitos fixados.
- INSTALADOR-PASSOS. Consultas sem efeitos, execução isolada, repetição sem escrita e recusas observáveis.
- INSTALADOR-MODELO. Retomada por byte, conferência antes de publicar e gravação dos caminhos somente após validação.
