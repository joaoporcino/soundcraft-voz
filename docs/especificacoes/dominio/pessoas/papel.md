---
nome: "Papel"
resumo: "Contrato do modelo desejado para papel."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["../../../sistema-atual/dominio/pessoas/papel.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado continua proposto; há uma função pura local de validação/criação cadastral limitada a ID opaco, código e nome.
- Integração: A representação não inclui concessões, não consulta regras ACL e não equivale à tabela histórica nem a cadastro persistente.
- Validação: Testes unitários locais cobrem campos textuais, preservação dos valores e rejeição de campos fora do recorte; persistência, identidade global e autorização não foram validadas.

# Papel

Papel configurável que uma pessoa pode assumir em equipe ou evento. Uma pessoa e seu participante no evento podem ter vários papéis; concessões aplicáveis se acumulam. A instalação futura oferece perfis iniciais e administradores autorizados podem criar perfis e alterar concessões durante o uso. Não há negações explícitas; identidade das demais interfaces e escopo permanecem pendentes.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.papel",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/pessoas/papel.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "texto",
      "restricoes": "ID opaco não vazio somente para a representação local implementada; preservado e comparado exatamente. Identidade persistente/global e unicidade ainda pendentes."
    },
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "no recorte local, texto não vazio preservado sem normalização; formato, unicidade, obrigatoriedade fora do recorte e semântica de catálogo permanecem pendentes. Classificação: persistido (proposto); origem: cadastro/configuração do papel."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "no recorte local, texto não vazio preservado sem normalização; limites e obrigatoriedade fora do recorte permanecem pendentes. Classificação: persistido (proposto); origem: cadastro/configuração do papel."
    },
    {
      "nome": "acessos",
      "tipo": "visao de referencias a modelo.regra_acesso",
      "restricoes": "regras de acesso associadas ao papel; contexto e escopo configuraveis; formato pendente; Classificação: desconhecido se associação configurada ou visão derivada; política ACL ainda pendente, não concede acesso por referência."
    }
  ],
  "referencias_entidades": [
    "modelo.regra_acesso"
  ],
  "operacoes": [
    {
      "nome": "criarPapel",
      "estado": "implementado",
      "entrada": "objeto com id opaco, codigo e nome textuais não vazios",
      "saida": "nova representação local {id, codigo, nome}",
      "regras": "Preserva exatamente os três valores; rejeita forma ou campo fora do recorte. Não inclui nem calcula acessos, não referencia concessões e não autoriza ações."
    }
  ],
  "limitacoes": "Somente representação local pura de id/codigo/nome está implementada. Persistência, catálogo, identidade persistente/global, unicidade, operações de alteração/remoção, concessões e aplicação ACL permanecem pendentes. A função não concede acesso."
}
```

## Persistência e ciclo de vida dos campos

Código e nome são dados cadastrais com persistência proposta, ainda sem implementação. O campo `acessos` permanece desconhecido quanto à persistência ou derivação, pois a política ACL e sua relação com regras ainda não foram definidas. Alterações futuras de política exigirão reavaliação de autorizações; identidade, invalidação e recuperação ainda não têm contrato. Referenciar uma regra não concede acesso.


## Limites e regras

As referências não implicam tabelas ou classes já existentes. A função local recebe `id`, `codigo` e `nome` como textos não vazios, preservados exatamente; o `id` é opaco e serve apenas para representação local, sem definir identidade global ou persistente. Nenhum formato ou unicidade do `codigo` foi inferido. O [cadastro atual](../../../sistema-atual/dominio/pessoas/papel.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio

`criarPapel` constrói uma representação nova com `id`, `codigo` e `nome`. `acessos` fica fora da entrada e do resultado desta função; não consulta, agrega ou concede regras. Compor concessões depende do ator, contexto e escopo e pertence ao componente de acesso, não ao cadastro do papel. Não há persistência nem exposição por interface decorrente deste registro.
