---
nome: "Passos da instalação"
resumo: "Consultar e executar a preparação local por etapa."
status: "em_construcao"
ultima_alteracao: "2027-01-02"
links_referencia: ["../../../interfaces/instalador.md", "../../../integracoes/adapters/parakeet.md"]
---
## Situação atual

- Entregas: INSTALADOR

# Passos da instalação

Código [passos-instalacao.js](../../../../../src/aplicacao/casos-de-uso/instalacao/passos-instalacao.js).

## Objetivo

Preparar a instalação JSON existente e retomar a partir do estado observado.

## Entrada

O [instalador](../../../../../src/composicao/instalador.js) recebe a fronteira local do terminal, a raiz do projeto e LOCALAPPDATA. Injeta a leitura de mesa, os [programas](../../../../../src/integracoes/adapters/instalacao-programas.js) e os [arquivos](../../../../../src/integracoes/adapters/instalacao-modelo.js). Cada passo expõe `consultar()` e `executar(dados)`. A execução do modelo aceita `progresso({ arquivo, bytes, total })` e `sinal`, um `AbortSignal` que interrompe o download.

## Fluxo

1. Programas verifica Node a partir de 22.13.0 e Python 3.12 pela `.venv` do projeto ou pelo lançador `py -3.12`. A instalação dos executáveis é manual. Sem Python, o passo indica o endereço oficial e a reabertura do instalador.
2. Node compara `node_modules/.package-lock.json`, que o npm grava ao terminar, com o lockfile: versão, integridade e pasta de cada biblioteca do sistema atual. Biblioteca de desenvolvimento ausente não impede o uso. Confere também `npm ls`. Assim, aceita o que foi instalado por `npm ci` ou `npm install` e recusa a instalação pela metade. Se faltar, executa npm ci depois de conferir que [nenhum arquivo está em uso](#arquivos-em-uso).
3. Python cria a .venv do projeto se ausente e confere as versões fixadas nos requirements de captura e Parakeet. Instala pelo pip da .venv quando necessário e diz quais bibliotecas faltam, com a versão instalada e a exigida. Sem pip, repõe o pip com `ensurepip`, sem apagar nada. Outro erro do pip é falha e preserva a pasta. Uma `.venv` cujo Python falta ou não executa é uma criação interrompida: o passo avisa que Enter apaga o conteúdo da pasta e cria outro, e só recria com `recriar: true`, enviado depois do aviso. Uma `.venv` de outra versão do Python é preservada e exige correção manual.
4. Cadastro confere o documento da instalação. Em um computador novo ele não existe, e Enter [cria o inicial](#cadastro-inicial).
5. Modelo verifica os cinco arquivos da [revisão fixada](../../../integracoes/adapters/parakeet.md) em `%LOCALAPPDATA%\soundcraft\modelos\parakeet-tdt-v3-ptbr-int8`, conforme a pasta declarada na ficha. Exige os tamanhos em bytes de encoder (654315598), decoder_joint (18309430), nemo128 (139764), vocabulário (93939) e configuração (91). Os cinco exigem também SHA-256. Reutiliza arquivos válidos sem download. A retomada usa Range e confere o início e o total de Content-Range. Resposta integral reinicia o parcial. Interrupção conserva o parcial, e o passo volta a `falta` para continuar. O download não tem prazo total; 60 segundos sem receber dados o encerram como falha de rede. Antes de baixar, confere o espaço em disco para o que falta, com folga de 64 MiB. Conteúdo inválido completo é descartado. Só promove arquivo conferido. Após verificar o conjunto e o Python, define os dois caminhos juntos com a revisão consultada. Se algum caminho preenchido divergir, retorna `falta` com “O serviço de voz usa outros caminhos. Enter troca pelos do instalador; P mantém.”. Só substitui com `trocarCaminhos: true` e a revisão do serviço exibida. Caminhos ausentes são preenchidos normalmente.
6. Mesa consulta as mesas ativas. Sem nenhuma, a consulta oferece criar a Soundcraft Ui24R e a execução explícita sem `mesa`, `endereco` ou `revisao` cadastra a mesa e sua primeira entrada física através do catálogo, sem presumir endereço ou outros equipamentos. Uma tentativa de testar uma mesa que deixou de estar ativa recusa, sem criar outra. Se o cadastro for recusado, informa a falha sem consultar a rede. Se existir mesa ativa, a reutiliza ou oferece a seleção. Para testar a conexão, a execução exige `mesa`, `endereco` e `revisao` da conexão exibida ou devolvida pelo formulário. Antes de ler a rede, compara os três com o cadastro ativo. Se faltar ou divergir algum dado, retorna `falhou` com “A conexão mudou. Confira o endereço e tente de novo.” sem leitura. Só o formulário grava a conexão. A confirmação vale na sessão para a mesma revisão. A reabertura exige novo teste explícito.
7. Provedor consulta a credencial e os limites do Jev. A execução aceita os campos de interpretação e usa a operação do serviço de voz. A credencial segue pela chamada privada da fronteira. O assistente usa os formulários do catálogo com a revisão da consulta e executa os testes dos passos sobre os valores salvos.
8. Microfones consulta a política de entradas administrativas. Com papel e alguma entrada configurados, apresenta a configuração como pronta. Se faltar, a execução explícita descobre dispositivos sem abrir fluxo, consulta papéis e propõe sua seleção. Nome de dispositivo e API repetidos, dispositivo indisponível ou sem vias não são oferecidos. Quem instala escolhe dispositivo, via e papel já cadastrado, revê os dados e confirma. Antes de gravar, o passo redescobre o dispositivo e confere disponibilidade, unicidade, faixa da via e revisão; a operação autorizada no catálogo salva uma entrada de cada vez sem apagar as demais. Cancelamento, descoberta inválida, conflito ou autorização negada não gravam. A presença de um dispositivo não comprova quem fala nem o sinal físico.

## Autorização

Cada `executar` exige confirmação de administrador local por `porta.autorizarInstalacao()` antes de consultar ou agir. Sem autorização, retorna `falhou` com “Acesso negado.” sem acesso a processo, rede, disco ou cofre. Consultas e alterações passam pela fronteira autorizada do catálogo. A execução explícita autoriza apenas o passo escolhido. O cadastro conserva os outros campos e a revisão protege contra alteração concorrente.

## Resultado e falhas

Cada resposta traz estado `pronto`, `falta` ou `falhou` e motivo. As consultas de tela usam `carregamentoDeTela: true` conforme CAL-16. A consulta evita downloads, instalações e acesso aos dispositivos. Repetir um passo pronto evita efeitos. Falhas de processo, rede, validação ou gravação permitem nova tentativa explícita. A mensagem omite detalhes do driver e segue as [causas reconhecidas](#causas-e-registro). Um conflito exige nova consulta.

### Cadastro inicial

O arquivo de cadastro fica fora do Git, então uma cópia nova do projeto não o traz. Sem ele, mesa, patch, provedor, limites e microfones respondem `falta` com “Crie primeiro o cadastro da instalação.”. Enter cria a pasta e o documento com a mesa Soundcraft Ui24R (`mesa-ui24r`) e a entrada `INPUT1`, o mesmo que o passo da mesa cadastra, sem endereço, pessoa, equipamento ou ligação. A publicação é exclusiva: um arquivo existente, mesmo ilegível ou inválido, nunca é substituído, e o passo orienta a conferir o arquivo. A mensagem lembra de copiar antes o cadastro de outro computador. Outros dados iniciais dependem da PU-06.

### Arquivos em uso

O Windows não apaga uma biblioteca carregada, e o `npm ci` apaga `node_modules` antes de instalar. Com o sistema aberto, ele pararia no meio. Antes do `npm ci` e do pip, o adapter abre para escrita os arquivos `.node`, `.pyd`, `.dll` e `.exe` da pasta, sem alterá-los. Se algum recusar por estar em uso, nada é executado e a mensagem pede para fechar o terminal administrativo, a escuta e o instalador. A conferência só percebe programa que já carregou uma dessas bibliotecas. Por isso a tela também pede para fechar o terminal administrativo e a escuta antes do npm ci. Se a instalação parar no meio, repetir com tudo fechado completa.

### Causas e registro

Os [adapters](../../../../../src/integracoes/adapters/instalacao-falhas.js) reconhecem a causa pelo código do sistema e pela saída do npm e do pip: `em_uso`, `sem_rede`, `download_recusado`, `sem_espaco`, `sem_permissao` e `sem_python`. Cada uma tem uma [orientação](../../../../../src/aplicacao/casos-de-uso/instalacao/apoio/falhas-instalacao.js); sem causa reconhecida, vale a mensagem do passo.

As falhas ao executar os passos programas, Node, Python e modelo, e a falha ao abrir o assistente, vão para `%LOCALAPPDATA%\soundcraft\instalacao.log`, com data, passo, causa e o final da saída. A tela cita o arquivo. O registro fica fora do projeto, recomeça ao passar de 256 KiB e retira a credencial dos endereços. Os passos de credencial, mesa e microfones não escrevem nele.

## Casos de uso usados

Consulta limitada da mesa, listagem de entradas do computador e consulta da credencial do Jev pela composição e pelo catálogo.

## Critérios de aceite

- INSTALADOR-FICHAS. Uma ficha por tipo, com campos do catálogo e requisitos fixados.
- INSTALADOR-PASSOS. Consultas sem efeitos, execução isolada, repetição sem escrita, recusa sem efeitos em cada passo e leitura exclusiva da conexão exibida.
- INSTALADOR-UI24R-INICIAL. Sem mesa ativa, a execução explícita cadastra a Ui24R e sua primeira entrada pelo catálogo; com mesa ativa, não cadastra outra. Recusa do catálogo ou ID existente preserva dados e não acessa rede. Testes não usam mesa física.
- INSTALADOR-RECUPERACAO. Recusa com arquivo em uso antes de apagar, `.venv` interrompida recriada só após o aviso, causa e biblioteca ausente ditas e detalhe no registro local.
- INSTALADOR-CADASTRO. Computador novo criado por Enter, cadastro existente preservado e recusa sem autorização.
- INSTALADOR-DOWNLOAD. Interrupção que conserva o parcial, parada por falta de dados e recusa por falta de espaço, sem publicar o arquivo.
- INSTALADOR-MODELO. Retomada por byte, conferência antes de publicar e reuso sem download, gravação após validação e troca de caminhos divergentes só com consentimento.

## Preparação da Ui24R

Quando nenhuma opção de papel existir, a configuração da primeira entrada administrativa deve oferecer a criação explícita do papel administrador já definido no domínio. A confirmação executa o cadastro pelo catálogo local e sua autorização; consulta e descoberta não criam papel, e uma recusa não muda a ACL. A escolha posterior da via e do papel continua explícita e não cria pessoa fictícia. A opção não recria automaticamente uma política desativada.

O recorte usa Soundcraft Ui24R como modelo inicial, sem seleção de modelo. O endereço deve ser informado ou escolhido entre os que já existem; a instalação não presume endereço ou conectividade. O assistente revisa e salva rotas de patch observadas; a importação integral do estado e o inventário completo das capacidades ainda não estão disponíveis.

O preenchimento de dados tem origens distintas, que precisam ser apresentadas na revisão:

- **Capacidade do modelo:** portas físicas, canais e saídas que forem confirmados na documentação da Ui24R. Uma porta existente não indica que algo esteja conectado.
- **Estado observado:** somente valores e rotas recebidos e reconhecidos pela sessão ativa. A observação atual reconhece parte das rotas de entrada e auxiliares e controles de canal; uma ausência ou origem não reconhecida não autoriza preencher nem apagar o dado.
- **Cadastro informado:** nomes de equipamentos, pessoas e seus vínculos dependem da informação ou confirmação de quem instala. Não criar microfones, equipamentos externos, pessoas, conexões físicas ou associações apenas pela existência de sinal ou de uma porta.

O assistente usa a [revisão do patch observado](../../../dominio/mesa/roteamento-mesa.md) e mostra diferenças e a quantidade de valores desconhecidos antes da gravação. Ao confirmar, revalida autorização, identidade da mesa, revisão da conexão, geração e revisão das observações e versão do cadastro; em divergência, recusa sem gravar e oferece uma nova leitura. O cadastro existente é preservado na retomada. A observação não altera a mesa. Os testes usam portas simuladas e verificam destino, mudanças aceitas, recusas e ausência de gravações indevidas.

A documentação do fabricante descreve o envio da Ui24R ao computador com as vias 1–2 para master, 3–10 para AUX 1–8 e entradas começando na via 11; o patch USB-DAW de canais é o retorno do computador à mesa. A interface deve tratar esse mapeamento como capacidade do modelo, considerar como o driver apresenta as vias e oferecer verificação antes de vincular um microfone. [Harman: gravação multicanal com DAW](https://help.harmanpro.com/en_US/ui24r-multitrack-recording-with-a-daw). O teste de sinal real continua sujeito à autorização específica para áudio físico.

O módulo novo `src/composicao/instalador-observacao.js` compõe a sessão de observação e o caso `criarCadastroPatchObservado`; não é uma implementação paralela do cadastro. A porta privada do instalador inicia somente com a identidade do terminal e a conexão exibida, mantém a sessão aberta entre revisão e confirmação e sempre a encerra ao concluir, pular ou fechar. A confirmação exige a mesma conexão, autorização e proposta; o caso de uso revalida geração, revisão de observação e do cadastro. O assistente mostra a lista de mudanças e os destinos desconhecidos antes de confirmar. A validação usa simulador e porta injetada, sem mesa física.

Pendências do contrato: esquema e versões para capacidades e o conjunto de demais campos importáveis além do patch conhecido. A proposta não estabelece que toda a mesa já seja observável.
