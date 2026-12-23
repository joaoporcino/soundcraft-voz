---
nome: "Ajuste de retorno por texto com concessões"
resumo: "Contrato da composição supervisionada entre cadastro, política de acesso, harness, Jev e sessão de retorno."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["piloto-voz-retorno.md", "executor-operacoes.md", "../harness-interpretacao.md", "../dominio/acesso/gestao-acesso.md", "../integracoes/adapters/jev.md", "../interfaces/cli/especificacao.md"]
---
## Situação atual

- Entregas: RETORNO-TEXTO-ACL, JEV-CHOICE-ACOES

# Ajuste de retorno por texto com concessões

## Escopo

Um pedido digitado ou tipado em opções altera o nível absoluto de envios no próprio AUX. A composição usa configuração do piloto com fork fixado e endereço `127.0.0.1:PORTA`. O comando de interpretação oferece o modo singular publicado e o ensaio local de um plano com até dois ajustes. Captura, mute, ajuste relativo e administração de perfis ficam para outras entregas.

## Entrada e sessão supervisionada

`soundcraft retorno interpretar --texto-pedido FRASE --autorizar-jev true [--prazo-ms N] [--json]` usa o caminho absoluto ou relativo informado ao processo por `SOUNDCRAFT_SESSAO_RETORNO`. O supervisor local escolhe e protege esse arquivo de configuração e o cadastro apontado por ele antes da execução. As permissões do sistema operacional sobre os arquivos e o processo definem essa fronteira supervisionada.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "piloto.sessao_retorno_texto",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/retorno-texto-acl.md",
  "campos": [
    {"nome": "formato", "tipo": "texto", "restricoes": "obrigatório; constante soundcraft.retorno-texto-acl.v1"},
    {"nome": "config_piloto", "tipo": "texto", "restricoes": "obrigatório; caminho do cadastro JSON do piloto, resolvido a partir da pasta da sessão"},
    {"nome": "pessoa", "tipo": "texto", "restricoes": "obrigatório; ID único de pessoa no cadastro do piloto"},
    {"nome": "contexto", "tipo": "texto", "restricoes": "obrigatório; ID da política de acesso aplicável à sessão"},
    {"nome": "papeis", "tipo": "lista de texto", "restricoes": "obrigatória, com pelo menos um ID de papel distinto"},
    {"nome": "regras", "tipo": "lista", "restricoes": "obrigatória; concessões do avaliador existente, com permissões ler_fonte e nivel_envio e escopo exato {canal, aux}, ambos números iniciados em 1 representados como texto"},
    {"nome": "rotulos_compartilhaveis", "tipo": "objeto", "restricoes": "obrigatório; chave canônica do canal iniciada em 1 → um rótulo genérico aprovado pelo supervisor, também presente nos nomes da fonte no cadastro"}
  ],
  "referencias_entidades": ["piloto.configuracao", "modelo.regra_acesso", "modelo.harness_contexto"],
  "operacoes": "nao definidas"
}
```

O arquivo de sessão é fechado. Ator, papéis e AUX são resolvidos antes da interpretação. O AUX vem da atribuição da pessoa no cadastro local e as duas concessões devem corresponder ao par canal/AUX. Um rótulo exige as duas concessões e permissão explícita de compartilhamento. Pode conter letras separadas por espaço ou hífen e ter até 48 caracteres. Identidade ausente, cadastro incorreto, configuração incompatível ou falta de concessão impedem a operação. A credencial Jev vem de `TYPESAFE_API_KEY` no ambiente do processo.

### Operação compartilhada

O catálogo comum registra `nivel_envio` com `fonte` (canal inteiro de 1 a 24) e `nivel` (inteiro de 0 a 100). A projeção da CLI publica `soundcraft retorno ajustar --fonte CANAL --nivel NIVEL [--json]`. O comando usa a mesma sessão supervisionada, prazo de leitura de 3000 ms e os códigos de saída do ajuste singular. A autorização exige leitura e ajuste do par canal/AUX. O rótulo compartilhável é necessário para apresentar a fonte ao Jev.

O harness projeta do mesmo registro a referência de canal para a escolha do Jev. O preflight resolve essa referência para o canal da sessão. Os dois caminhos despacham o mesmo ID e os parâmetros tipados pela [fachada comum](../interfaces/indice.md#catálogo-comum-e-exposição-por-interface). A autorização é revalidada antes de escrever. Um plano usa uma única sessão da mesa e despacha cada posição pela fachada, em ordem e com as travas da sessão.

## Interpretação e efeito

### Modo singular publicado

O recorte aceita uma linha de até 200 caracteres e uma instrução completa da forma `Coloque o violão em 55 no meu retorno`, com os verbos `ajuste`, `coloque` ou `coloca`, artigo opcional e preposição `em` ou `para`. Também aceita comentários simples da forma `O violão está bom assim`. O nível explícito é um inteiro de 0 a 100. A frase é normalizada e enquadrada localmente antes de enviar texto. Expressões incompletas, múltiplas ações e outros destinos saem sem efeito. A frase enviada é montada com os termos reconhecidos e um rótulo autorizado. O operador fornece rótulos genéricos para esse recorte. Cadastro, política, identidade, AUX, endereço e credencial ficam fora do corpo HTTP.

Na primeira etapa, Jev escolhe entre `nivel_envio`, `sem_comando` e `duvida` a partir do catálogo disponível. Na segunda, o Jev escolhe fonte e nível entre opções geradas para a operação. As fontes levam IDs opacos e rótulos autorizados. O nível tem como candidato o inteiro explícito da frase. Cada pergunta de argumento permite indicar indefinição. O resultado precisa corresponder integralmente à frase reconhecida. A tradução local monta uma proposta `harness.v1` validada por preflight e semântica antes do despacho ao caso de uso do retorno.

O retrato contém todos os canais elegíveis para a operação no escopo da sessão e as referências necessárias para validar a proposta. O snapshot do cadastro e das concessões é conferido durante a interpretação e, de novo, depois da leitura inicial e imediatamente antes de pedir a escrita à sessão. Mudança detectada invalida o pedido. A sessão verifica geração, escopo, revisão, teto e passo e exige nova observação antes de declarar o ajuste observado. Cada invocação aceita uma tentativa. Entrega incerta exige nova leitura em uma sessão posterior.

O prazo padrão de 3000 ms pode ser configurado entre 250 e 60000 ms. Aplica-se por etapa de interpretação e de observação. A CLI retorna objeto único ou saída legível. Código 0 indica `sem_comando`, ajuste `observado` ou `sem_alteracao` após fechamento confirmado quando houve sessão. Código 1 indica recusa, falha ou resultado desconhecido. Código 2 indica erro de argumentos. Ajuda funciona sem sessão ou conexão.

O campo `estado` distingue falta de identidade (`identidade_indisponivel`), configuração recusada (`sessao_invalida` ou `configuracao_invalida`), pedido fora do recorte (`pedido_fora_do_escopo`), falta de concessão (`acesso_negado`), revogação durante a interpretação (`contexto_obsoleto`), dúvida ou divergência (`duvida` ou `interpretacao_invalida`) e falha do Jev (`falha_provedor` ou `timeout`). A saída conserva o estado e o encerramento reportados pela sessão da mesa quando aberta.

### Ensaio local do loop

O supervisor seleciona o ensaio no mesmo comando com `SOUNDCRAFT_JEV_PORTA_LOCAL` no ambiente. A variável recebe uma porta decimal de 1 a 65535 para um simulador do Jev em `http://127.0.0.1:PORTA/v1/systemone`, sem credencial, redirecionamento ou fallback externo. Um valor inválido retorna `configuracao_invalida`. A ausência da variável seleciona o modo singular. O ensaio usa frases e cadastros fictícios e exige `--autorizar-jev true`.

O [loop do harness](../harness-interpretacao.md#loop-de-interpretação-com-jev) recebe a frase original. Cada escolha de operação recebe o plano já aceito e as fontes compartilháveis com rótulo único no próprio retorno. Cada consulta de argumentos inclui também a posição e a operação escolhida. O loop usa até dois ajustes, cinco requisições locais e um prazo total de interpretação igual a `--prazo-ms`. A observação na mesa mantém o prazo por etapa. `fim` com plano vazio retorna `sem_comando`. Dúvida, resposta incompatível, revisão obsoleta, cancelamento, prazo ou tentativa de incluir uma terceira ação descartam todo o plano antes de conectar à mesa. Exceder a capacidade retorna `limite`.

Uma proposta para frase com negação ("não", "nem", "nunca" ou "jamais") vira `duvida` com motivo `negacao_na_frase`, depois das consultas e antes de conectar à mesa, pela [guarda local da frase](piloto-voz-retorno.md#guarda-local-da-frase). A parte de pedido composto não se aplica ao loop, que aceita até duas ações. O modo singular já recusa negação e pedido composto pelo enquadramento local da frase.

O preflight valida a proposta inteira e o executor usa uma única sessão de mesa para manter a cota, as observações da geração e as demais travas do piloto. Cada ação é revalidada antes de escrever. Uma desconexão, recusa ou entrega desconhecida interrompe a fila sem reenvio. Quando a execução começa, o resultado contém `estado`, `resultados` em ordem (cada item com `posicao` e o retorno da sessão) e `encerramento`. O estado é `observado` se houve efeito e todas as ações concluíram, `sem_alteracao` se todas já estavam no nível pedido ou o estado da primeira ação interrompida. Os resultados anteriores são preservados, e código 0 exige conclusão com encerramento confirmado. A recusa anterior à execução retorna apenas seu estado.

## Validação

Exercitar catálogo, projeção dos dois corpos HTTP e executor com concessões fictícias, cadastro JSON temporário e WebSocket local. Verificar resultado observado, falta de concessão, contexto revogado, pedido incompleto, ambiguidade, divergência do modelo e entrega incerta sem reenvio.

No loop, usar o executável com HTTP e WebSocket locais. Conferir os níveis e a ordem de dois ajustes, `fim` antes da primeira escrita, descarte do plano por dúvida, falha ou revisão obsoleta e interrupção da fila quando a mesa recusar ou perder a conexão.

## Questões abertas

A ampliação para uso real exige aplicar a [política de contexto do harness](../harness-interpretacao.md#gestão-do-contexto-e-execução) e confirmar a configuração da conta Jev, incluindo ZDR, para a avaliação autorizada (PU-04).
