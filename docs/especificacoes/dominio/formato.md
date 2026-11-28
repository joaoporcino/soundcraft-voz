---
nome: "Formato de especificação de entidade"
resumo: "Todo Markdown do projeto em README.md, AGENTS.md e docs/ começa com um cabeçalho YAML entre linhas ---. Use as chaves nome e resumo (textos não vazios), status, ultima_alteracao (data AAAA-MM-DD) e li"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["indice.md", "../../sistema-atual/mapa-dados-sqlite.md", "../../plano-de-execucao.md"]
---
## Situação atual

- Estado: Formato inicial de especificação de entidades definido; versão e ferramenta de validação de aderência sujeitas a evolução.
- Integração: Especificações em subpastas conceituais, vinculadas ao [índice](indice.md); não alteram a estrutura do código.
- Validação: Revisão documental inicial e verificação estrutural de links; nenhuma análise automática de aderência ao código foi implementada nesta entrega.

# Formato de especificação de entidade

## Cabeçalho YAML dos documentos

Todo Markdown do projeto em `README.md`, `AGENTS.md` e `docs/` começa com um cabeçalho YAML entre linhas `---`. Use as chaves `nome` e `resumo` (textos não vazios), `status`, `ultima_alteracao` (data `AAAA-MM-DD`) e `links_referencia` (lista de caminhos relativos ao documento ou URLs). Use valores em uma linha com sintaxe JSON válida, que também é YAML, para possibilitar verificação sem dependência adicional. Uma lista vazia é permitida quando não houver referência identificada.

Os valores de `status` são `nao_avaliado`, `em_construcao`, `implementado`, `validado`, `bloqueado` e `substituido`. `nao_avaliado` indica que o estado não foi revisado; `implementado` exige evidência de implementação, e `validado` exige evidência e escopo explícitos no corpo. Um único status resume o documento e não substitui detalhes por funcionalidade. Atualize `ultima_alteracao` ao modificar o arquivo; a inclusão inicial do cabeçalho conta como alteração documental, não como validação técnica. Mantenha resumo e referências coerentes, sem inventar fatos.

```yaml
---
nome: "Nome do documento"
resumo: "Descrição curta do conteúdo."
status: "em_construcao"
ultima_alteracao: "2026-11-23"
links_referencia: ["../arquitetura.md"]
---
```

Cada entidade documentada tem um arquivo com situação atual, propósito, contrato estruturado, campos, relações, operações, regras e limitações. Um mesmo conceito pode possuir contrato de domínio e representação de persistência distintos: identificar explicitamente o nível descrito e não afirmar que uma tabela é uma classe. Documentos refletem comportamento observado ou proposta marcada como tal. O [mapa geral](../../sistema-atual/mapa-dados-sqlite.md) apresenta relações entre entidades; detalhes pertencem às especificações individuais.

## Ciclo de vida e origem dos campos

Antes de implementar uma entidade, documentar para cada campo relevante sua fonte, se é dado persistente do sistema, estado observado transitório, configuração salva explicitamente ou visão derivada, além de regras de recuperação, atualização e valor desconhecido. Um conceito pode ter mais de uma representação desde que a relação e a fonte de verdade sejam explícitas; não presumir que todo campo da entidade é uma coluna de banco. Segredos exigem contrato e armazenamento específicos. Quando ainda não definido, registrar a lacuna no próprio contrato e no plano; não inventar campos ou afirmar que os contratos existentes já foram classificados.

O contrato `soundcraft.entidade.v1` ainda não define uma propriedade estruturada padronizada para essa classificação; até sua evolução, registrar a informação no texto ou em `restricoes`, sem introduzir um segundo padrão de contrato. O mapa gerado não verifica persistência nem aderência ao código. Veja a [arquitetura](../../arquitetura.md#persistência-e-estado-operacional-da-mesa).

## Metadados estruturados

O padrão único é um contrato estruturado em bloco `json`, identificado por `formato: soundcraft.entidade.v1`, `id`, `estado`, `fonte` e `campos`. Cada campo tem `nome`, seu tipo (`tipo` para domínio ou `tipo_sqlite` para persistência) e `restricoes`; campos embutidos usam outra lista `campos`. Restrições devem informar obrigatoriedade, valores e regras conhecidos ou explicitar a pendência. Relacionamentos, operações, persistência e limitações são registrados quando pertinentes. Para persistência existente, preservam-se `referencias_tabelas` e `operacoes_registry`; para modelo futuro, usam-se `referencias_entidades`, `operacoes` e `limitacoes` quando pertinentes. `estado: proposto` não comprova implementação.

Um documento pode conter mais de um contrato nesse mesmo padrão quando descreve representações diferentes, como a tabela SQLite existente e a interface proposta, identificados separadamente. Tipos de SQLite não são tipos de domínio: nomes dos campos persistidos são os do esquema. Operações do cadastro são nomes reais expostos pelo código, não uma declaração de métodos da entidade ou de assinaturas completas. Exemplos de dados não substituem o contrato.

Para métodos de domínio propostos independentes de CRUD, `operacoes` é uma lista no mesmo contrato v1. Cada item informa `nome`, `estado`, `entrada`, `saida` e `regras`. O estado `proposto_incompleto` identifica comportamento em definição: descrições de tipos, erros, pré-condições, efeitos e pontos não decididos não formam uma assinatura executável nem autorizam sua exposição. Se nenhuma responsabilidade própria puder ser estabelecida, manter `operacoes` como `nao definidas` e explicar a pendência no documento. Métodos pertencem à entidade quando expressam suas invariantes ou comportamento; coordenação entre objetos, autorização, persistência e acesso a equipamento externo pertencem a outras responsabilidades. Atualizar o estado somente com evidência apropriada.

Nos candidatos desta rodada, `entrada` e `saida` descrevem dados conceituais; `regras`, em conjunto com as limitações do contrato, descreve comportamento, pré-condições conhecidas e decisões pendentes. Predicados e consultas não alteram dados. Métodos cuja saída é proposta ou intenção produzem uma descrição da alteração pretendida, sem modificar o estado físico observado nem persistir ou enviar comandos; se o contrato mencionar construção inicial, seu resultado é apenas o objeto inicial proposto. Qualquer pré-condição, formato de erro, efeito ou tipo não descrito continua pendente, não é implicitamente permitido. Os nomes não autorizam exposição automática ou provam que a alteração possa ser executada.

Cada `id` identifica um contrato, é único no inventário documental e permanece estável enquanto representar o mesmo contrato. Contratos de persistência e de domínio têm identificadores distintos. `fonte` identifica o caminho de código para comportamento implementado; quando ainda não há implementação, identifica a origem documental da proposta. Não atribuir ao código uma proposta não implementada. Nomes de campos no contrato existente devem corresponder à fonte; alterações de nome ou semântica exigem atualizar o contrato e registrar a mudança, sem reutilizar um identificador para uma entidade diferente.

O bloco é uma convenção documental preliminar, não um JSON Schema nem contrato executável. A semântica de nulidade, chaves compostas, tipos de aplicação, assinatura de cada operação, regras transacionais e casos de uso ainda precisa de formalização antes de um comparador automático confiável. Em particular, texto livre em `restricoes` não é garantia de interpretação automática. Uma evolução compatível deverá definir representação estruturada dessas propriedades e uma estratégia para migrar os contratos existentes, sem declarar que já são verificáveis integralmente. É proibido inferir métodos, classes, permissões ou recursos físicos a partir de uma tabela.

## Evolução e validação

Revisar cada campo e operação na fonte indicada e complementar com regras e exemplos observáveis. Alterações devem preservar os estados e limitações. O verificador de documentação atual checa campos iniciais e links locais, não valida valores do bloco nem comprova comportamento. Uma futura ferramenta poderá ler os contratos, verificar identificadores e formato, comparar persistência com introspecção SQLite e analisar código por AST/tipos; testes de comportamento poderão verificar regras. Deve distinguir propostas sem implementação de divergências no código existente, e reportar o que não consegue avaliar. Essa ferramenta ainda não existe. O [plano](../../plano-de-execucao.md) acompanha implementação e resultados.


## Mapa gerado

Execute `npm run docs:map` ao criar ou modificar contratos; o arquivo [mapa gerado](mapa-gerado.md) reúne campos e referências declaradas por estado. O CI executa `npm run docs:map:check` e acusa mapa desatualizado; ele não reescreve arquivos automaticamente. O gerador lê contratos em `docs/especificacoes/` e `docs/sistema-atual/dominio/`, incluindo componentes e dados legados, e identifica JSON inválido, IDs duplicados e referências não resolvidas, sem inventar cardinalidades ou comprovar aderência ao código. Referências declaradas podem incluir relações e dependências e devem ser revisadas na fonte.
