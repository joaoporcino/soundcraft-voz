---
nome: "Ajuste de retorno por texto com concessões"
resumo: "Contrato da composição supervisionada entre cadastro, política de acesso, harness, Jev e sessão de retorno."
status: "em_construcao"
ultima_alteracao: "2026-12-08"
links_referencia: ["piloto-voz-retorno.md", "executor-operacoes.md", "../harness-interpretacao.md", "../dominio/acesso/gestao-acesso.md", "../integracoes/adapters/jev.md", "../interfaces/cli/especificacao.md"]
---
## Situação atual

- Entregas: RETORNO-TEXTO-ACL

# Ajuste de retorno por texto com concessões

## Escopo

Um pedido digitado altera o nível absoluto de um envio no próprio AUX. A composição experimental usa configuração do piloto com fork fixado e endereço `127.0.0.1:PORTA`. Captura, mute, ajuste relativo, lotes e administração de perfis ficam para outras entregas.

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

## Interpretação e efeito

O recorte aceita uma linha de até 200 caracteres e uma instrução completa da forma `Coloque o violão em 55 no meu retorno`, com os verbos `ajuste`, `coloque` ou `coloca`, artigo opcional e preposição `em` ou `para`. Também aceita comentários simples da forma `O violão está bom assim`. O nível explícito é um inteiro de 0 a 100. A frase é normalizada e enquadrada localmente antes de enviar texto. Expressões incompletas, múltiplas ações e outros destinos saem sem efeito. A frase enviada é montada com os termos reconhecidos e um rótulo autorizado. O operador fornece rótulos genéricos para esse recorte. Cadastro, política, identidade, AUX, endereço e credencial ficam fora do corpo HTTP.

Na primeira etapa, Jev escolhe entre `nivel_envio`, `sem_comando` e `duvida` a partir do catálogo disponível. Na segunda, o Jev escolhe fonte e nível entre opções geradas para a operação. As fontes levam IDs opacos e rótulos autorizados. O nível tem como candidato o inteiro explícito da frase. Cada pergunta de argumento permite indicar indefinição. O resultado precisa corresponder integralmente à frase reconhecida. A tradução local monta uma proposta `harness.v1` validada por preflight e semântica antes do despacho ao caso de uso do retorno.

O retrato contém todos os canais elegíveis para a operação no escopo da sessão e as referências necessárias para validar a proposta. O snapshot do cadastro e das concessões é conferido durante a interpretação e, de novo, depois da leitura inicial e imediatamente antes de pedir a escrita à sessão. Mudança detectada invalida o pedido. A sessão verifica geração, escopo, revisão, teto e passo e exige nova observação antes de declarar o ajuste observado. Cada invocação aceita uma tentativa. Entrega incerta exige nova leitura em uma sessão posterior.

O prazo padrão de 3000 ms pode ser configurado entre 250 e 60000 ms. Aplica-se por etapa de interpretação e de observação. A CLI retorna objeto único ou saída legível. Código 0 indica `sem_comando`, ajuste `observado` ou `sem_alteracao` após fechamento confirmado quando houve sessão. Código 1 indica recusa, falha ou resultado desconhecido. Código 2 indica erro de argumentos. Ajuda funciona sem sessão ou conexão.

O campo `estado` distingue falta de identidade (`identidade_indisponivel`), configuração recusada (`sessao_invalida` ou `configuracao_invalida`), pedido fora do recorte (`pedido_fora_do_escopo`), falta de concessão (`acesso_negado`), revogação durante a interpretação (`contexto_obsoleto`), dúvida ou divergência (`duvida` ou `interpretacao_invalida`) e falha do Jev (`falha_provedor` ou `timeout`). A saída conserva o estado e o encerramento reportados pela sessão da mesa quando aberta.

## Validação

Exercitar catálogo, projeção dos dois corpos HTTP e executor com concessões fictícias, cadastro JSON temporário e WebSocket local. Verificar resultado observado, falta de concessão, contexto revogado, pedido incompleto, ambiguidade, divergência do modelo e entrega incerta sem reenvio.

## Questões abertas

Política de compartilhamento real e escolha de provedor continuam vinculadas a PU-03 e PU-04.
