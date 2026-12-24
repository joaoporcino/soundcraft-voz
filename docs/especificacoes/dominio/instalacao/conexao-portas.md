---
nome: "Conexão externa entre portas"
resumo: "Contrato do registro de conexões entre portas de equipamentos: conectar, desconectar e consultar."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../equipamentos/equipamento.md", "via-interna.md", "vinculo-entrada.md"]
---
## Situação atual

- Entregas: INSTALACAO-CONEXAO-PORTAS, GESTAO-CADASTROS-CLI
- Estado: conectar, desconectar e consultar implementados no documento JSON da instalação, na CLI e no terminal. A avaliação do sentido do sinal continua proposta.
- Integração: registro local; não comanda a mesa nem comprova cabo ou sinal.
- Validação: testes locais com porta em memória, CLI com JSON temporário e terminal em quadros simulados; sem teste físico.

# Conexão externa entre portas

Relação entre duas portas pertencentes a equipamentos; não cria uma porta independente de seu equipamento. É gravada em `conexoesPortas` do [cadastro da instalação](../../aplicacao/cadastro-instalacao.md).

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.conexao_portas",
  "estado": "implementado_json",
  "fonte": "docs/especificacoes/dominio/instalacao/conexao-portas.md",
  "campos": [
    {
      "nome": "extremidadeA",
      "tipo": "objeto de referencia a porta embutida",
      "restricoes": "obrigatorio",
      "campos": [
        {
          "nome": "equipamento",
          "tipo": "referencia a modelo.equipamento",
          "restricoes": "equipamento cadastrado, inclusive a mesa; ativo para conectar"
        },
        {
          "nome": "porta",
          "tipo": "identificador local",
          "restricoes": "porta embutida do equipamento"
        }
      ]
    },
    {
      "nome": "extremidadeB",
      "tipo": "objeto de referencia a porta embutida",
      "restricoes": "obrigatorio; diferente de extremidadeA",
      "campos": [
        {
          "nome": "equipamento",
          "tipo": "referencia a modelo.equipamento",
          "restricoes": "equipamento cadastrado, inclusive a mesa; ativo para conectar"
        },
        {
          "nome": "porta",
          "tipo": "identificador local",
          "restricoes": "porta embutida do equipamento"
        }
      ]
    },
    {
      "nome": "sentidoSinal",
      "tipo": "A_para_B, B_para_A, bidirecional ou desconhecido",
      "restricoes": "desconhecido quando omitido; nunca deduzido"
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "conectar",
      "estado": "implementado",
      "entrada": "duas extremidades e sentido opcional",
      "saida": "portas_conectadas ou recusado",
      "regras": "Portas de equipamentos ativos; porta ocupada e par repetido sao recusados."
    },
    {
      "nome": "desconectar",
      "estado": "implementado",
      "entrada": "duas extremidades em qualquer ordem",
      "saida": "portas_desconectadas ou recusado",
      "regras": "Remove somente o registro do par."
    },
    {
      "nome": "consultar",
      "estado": "implementado",
      "entrada": "equipamento opcional",
      "saida": "conexoes com nomes e atividade das extremidades",
      "regras": "Consulta nos dois sentidos; nao comprova sinal."
    },
    {
      "nome": "avaliarSentidoSinal",
      "estado": "proposto_incompleto",
      "entrada": "extremidades de origem e destino; sentido registrado",
      "saida": "permitido, nao permitido ou desconhecido",
      "regras": "Nao implementado."
    }
  ],
  "limitacoes": "Somente no documento JSON da instalacao; derivacao em Y, compatibilidade de sinal e verificacao fisica nao representadas."
}
```

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `extremidadeA` | `{equipamento, porta}` | equipamento cadastrado, inclusive a mesa, e porta dele |
| `extremidadeB` | `{equipamento, porta}` | o mesmo; diferente de `extremidadeA` |
| `sentidoSinal` | `A_para_B`, `B_para_A`, `bidirecional` ou `desconhecido` | vale `desconhecido` quando omitido; nunca é deduzido |

## Regras de registro

- As duas portas existem e pertencem a equipamentos ativos.
- As extremidades são diferentes. O par não se repete, em nenhuma ordem.
- Uma porta já conectada é recusada com `porta_ja_conectada`, informando a outra extremidade: a pessoa desconecta antes. É a opção mais restritiva.
- Um levantamento que já tenha uma porta em mais de uma conexão continua válido na leitura; nessa porta nada novo é conectado até que ela fique livre.
- Inativar um equipamento não apaga as conexões dele: a consulta mostra a extremidade como inativa, e desconectar continua permitido.
- Conectar portas é registro da instalação: não muda a mesa nem comprova conexão física, compatibilidade ou sinal.

## Operações

| Operação | Catálogo e CLI | Resultado |
| --- | --- | --- |
| Consultar | `conexao_portas_consultar`; `instalacao portas consultar [--equipamento ID]` | `lido` com `conexoes`; equipamento desconhecido responde `nao_encontrado` |
| Conectar | `conexao_portas_conectar`; `instalacao portas conectar --equipamento-a ID --porta-a CODIGO --equipamento-b ID --porta-b CODIGO [--sentido VALOR]` | `portas_conectadas` |
| Desconectar | `conexao_portas_desconectar`; `instalacao portas desconectar --equipamento-a ID --porta-a CODIGO --equipamento-b ID --porta-b CODIGO` | `portas_desconectadas` |

Recusas, sem gravação: `equipamento_inexistente`, `equipamento_inativo`, `porta_inexistente`, `sentido_invalido`, `extremidades_iguais`, `conexao_ja_existe`, `porta_ja_conectada` (com `equipamento`, `porta` e `conectadaA`), `conexao_inexistente` e as falhas do arquivo (`repositorio_ocupado`, `falha_gravacao`, `cadastro_invalido`).

A escrita é única e sob a trava do documento, com validação antes e depois, como nas [edições pontuais do levantamento](../../aplicacao/cadastro-instalacao.md#edições-pontuais-pelo-operador). Não há revisão própria das conexões: conectar confere a ocupação no momento da escrita, e desconectar identifica o par exato.

## Limites

- Derivação em Y, em que uma porta liga a mais de uma, não é representada pelas operações.
- O adapter SQLite não grava conexões, como já acontece com o [vínculo com a entrada](vinculo-entrada.md).
- Somente o terminal local edita. Não há operação por voz.
- Compatibilidade entre portas, percurso do sinal e verificação física não estão especificados. As [vias internas](via-interna.md) são outra relação.
