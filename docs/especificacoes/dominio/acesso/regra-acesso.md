---
nome: "Regra de acesso"
resumo: "Contrato proposto de regra de acesso na gestão de acesso."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["gestao-acesso.md", "../eventos/evento.md", "../pessoas/papel.md"]
---
## Situação atual

- Entregas: ACL-UNICA, ACL-CONCESSOES

# Regra de acesso

Concede a um perfil uma operação em um alcance. A pessoa acumula as regras dos perfis que valem para ela. Não há negação: ausência de regra não autoriza. O modelo está em [ACL única](gestao-acesso.md#acl-única).

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.regra_acesso",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/acesso/regra-acesso.md",
  "campos": [
    {
      "nome": "papel",
      "tipo": "referencia a modelo.papel",
      "restricoes": "Obrigatório. O perfil que recebe a regra. Persistido."
    },
    {
      "nome": "permissao",
      "tipo": "referencia a modelo.permissao",
      "restricoes": "Obrigatória. ID da operação do catálogo, `todas` ou `atribuir_perfil_administrador`. Persistida."
    },
    {
      "nome": "contexto",
      "tipo": "referencia a modelo.evento ou todos-os-eventos",
      "restricoes": "Obrigatório. `todos-os-eventos` é reservado e vale em qualquer evento, inclusive o padrão. Um ID de evento restringe a regra a ele. Persistido."
    },
    {
      "nome": "escopo",
      "tipo": "alcance ou alvo fixo",
      "restricoes": "Obrigatório. `{ alcance }` com proprio_retorno, proprio_canal ou qualquer, ou o alvo fixo da operação, como `{ mesa, canal, saida }`. Persistido; o alvo de um alcance próprio é resolvido a cada efeito e nunca é gravado."
    }
  ],
  "referencias_entidades": [
    "modelo.papel",
    "modelo.permissao",
    "modelo.evento"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Sem negação explícita. Hierarquia entre perfis e trava de escalada seguem na PU-35."
}
```

## Avaliação

A avaliação é uma função pura: recebe os perfis que valem para a pessoa, as regras, a operação, o evento, o alvo pedido e os alvos próprios da pessoa já resolvidos (`{ canais: [{ mesa, canal }], saidas: [{ mesa, saida }] }`). Concede se alguma regra tiver o perfil, a operação ou `todas`, o evento ou `todos-os-eventos`, e o escopo que cobre o alvo:

- alvo fixo: as mesmas chaves e os mesmos valores;
- `qualquer`: sempre;
- `proprio_retorno`: o alvo tem saída (`saida` ou `destino`) e ela está nas saídas da pessoa;
- `proprio_canal`: o alvo tem canal, ele está nos canais da pessoa e, se o alvo também tiver saída, ela está nas saídas da pessoa.

`todas` não cobre `atribuir_perfil_administrador`. Regra malformada, alvo inválido ou erro não concedem.
