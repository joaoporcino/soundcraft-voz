---
nome: "Permissão"
resumo: "Contrato proposto de permissão na gestão de acesso."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["gestao-acesso.md", "../eventos/evento.md", "../../../sistema-atual/dominio/pessoas/papel.md"]
---
## Situação atual

- Estado: Modelo proposto e incompleto; não implementado.
- Integração: Relacionado a [gestão de acesso](gestao-acesso.md), evento e papel; não declara mudanças no SQLite existente.
- Validação: Revisão documental das decisões do usuário; sem teste de código ou política real.

# Permissão

Identifica uma ação autorizável sobre um campo ou a execução de um comando tipado do sistema. O catálogo concreto de campos e comandos ainda não está definido. A permissão não contém um comando de shell e não comprova implementação. Sua relação com alvos e limites será definida na regra de acesso; autorização não substitui validação, revisão nem confirmação.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.permissao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/acesso/permissao.md",
  "campos": [
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "identificacao estavel da permissao autorizavel; formato, unicidade e obrigatoriedade pendentes; Classificação: desconhecido; persistência e ciclo de catálogo ACL não definidos."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "identifica campo na entidade; formato e obrigatoriedade pendentes; Classificação: desconhecido; identificador do descritor de campo, catálogo não definido."
    },
    {
      "nome": "operacao",
      "tipo": "referencia a operacao tipada",
      "restricoes": "para categoria comando, referencia explicita ao comando tipado; para campo nao se aplica; formato e obrigatoriedade pendentes; Classificação: desconhecido; referência a catálogo de operações ainda não definido."
    },
    {
      "nome": "categoria",
      "tipo": "texto",
      "restricoes": "valores propostos: campo ou comando; obrigatoria na representacao proposta; Classificação: desconhecido; parte do contrato ACL proposto, armazenamento não definido."
    },
    {
      "nome": "acao",
      "tipo": "texto",
      "restricoes": "para campo: ler ou alterar; para comando: executar; combinacoes sao distintas e nao implicam outras permissoes; Classificação: desconhecido; sem ciclo de catálogo ACL definido."
    },
    {
      "nome": "campo",
      "tipo": "objeto embutido",
      "restricoes": "para categoria campo, identifica explicitamente entidade e campo; para comando nao se aplica; formato de referencia pendente; Classificação: desconhecido; descritor embutido proposto, representação e persistência não definidas.",
      "campos": [
        {
          "nome": "entidade",
          "tipo": "identificador de entidade",
          "restricoes": "identifica tipo de entidade em catalogo; formato e obrigatoriedade pendentes; Classificação: desconhecido; identificador do descritor de campo, catálogo não definido."
        },
        {
          "nome": "nome",
          "tipo": "identificador de campo",
          "restricoes": "identifica campo na entidade; formato e obrigatoriedade pendentes; Classificação: desconhecido; identificador do descritor de campo, catálogo não definido."
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "operacoes": [
    {
      "nome": "correspondeAOperacao",
      "estado": "proposto_incompleto",
      "entrada": "identificador de operação e ação",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Compara a descrição desta permissão com uma operação tipada identificada; não autentica a origem, concede acesso, valida parâmetros/alvos nem resolve escopo, combinação ou conflitos de regras. Sem catálogo ou identificador suficiente, o resultado é desconhecido e não autoriza execução."
    }
  ],
  "limitacoes": "Modelo proposto; sem implementacao ou validacao. Formato executavel, catalogos, escopos, persistencia e operacoes exigem definicao; nao ha negacoes explicitas."
}
```

## Persistência, identidade e ciclo de vida

Todos os campos deste contrato ACL permanecem desconhecidos quanto à persistência: catálogo, armazenamento, atualização e revogação ainda não foram definidos. A descrição de uma permissão não autentica uma origem nem concede acesso. Identidade, persistência da política e revalidação/invalidação de decisões são pendências necessárias antes de implementar; ausência ou desatualização não autoriza.


## Campos e regras

| Campo | Tipo | Regra |
| --- | --- | --- |
| `codigo` | texto | identificacao estavel da operacao autorizavel; formato, unicidade e obrigatoriedade pendentes |
| `nome` | texto | descricao legivel da operacao; obrigatoriedade e limites pendentes |
| `operacao` | Referência a operação tipada | Para comando, identifica a operação; não se aplica a campo. |
| `categoria` | Texto | `campo` ou `comando` na proposta. |
| `acao` | Texto | `ler` ou `alterar` para campo; `executar` para comando. |
| `campo` | Objeto embutido | Para campo: identifica `entidade` e `nome` no catálogo. |

A estrutura não define uma API executável, valores padrão, persistência ou assinaturas. Ausência de regra ou informação não constitui autorização.


## Semântica e exemplos

- `campo` + `ler` autoriza considerar a leitura daquele campo no escopo concedido; não permite alterá-lo.
- `campo` + `alterar` trata uma alteração do campo; não concede leitura, execução de comandos ou escrita direta no banco. Mudanças passam pela operação de domínio existente e suas validações. A forma de exibir ou confirmar uma alteração sem acesso de leitura ainda precisa ser definida.
- `comando` + `executar` identifica um comando tipado específico, seus alvos e parâmetros autorizados; não concede acesso geral aos campos relacionados. Comandos que leem ou alteram dados devem cumprir as regras adicionais de campos e efeitos exigidas; a composição exata ainda precisa ser especificada para não abrir acesso indireto.

Por exemplo, permitir ler o nome de um equipamento não concede alterar seu nome; permitir executar um comando de ajuste não concede automaticamente acesso aos demais controles. Identidade da instância e limites como “somente o próprio retorno” pertencem ao escopo da regra, ainda não definido. Nenhum exemplo define uma permissão concedida a um papel real.

## Métodos de domínio propostos

`correspondeAOperacao` é uma comparação de descrições tipadas, não uma decisão de autorização. O objeto embutido `campo` é apenas um descritor de entidade e campo; não tem comportamento nem identidade independente. O método permanece `proposto_incompleto`: a forma do identificador de operação, os dados comparados e o tratamento de entradas incompletas não foram definidos. Resultado verdadeiro, isoladamente, não comprova identidade, escopo, permissão efetiva ou acesso e não libera execução. Não há implementação ou exposição decorrente deste registro.
