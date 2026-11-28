---
nome: "Equipamento de entrada"
resumo: "Fornece sinal ao sistema. Os exemplos acordados são microfone, violão e piano. O nome considera a função do equipamento no sistema."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["equipamento.md"]
---
## Situação atual

- Estado: Modelo futuro acordado em parte; criação pura local de equipamento de entrada e porta padrão implementada no recorte abaixo.
- Integração: A função retorna representação simples compatível com os campos locais de Equipamento e valida portas pela função `criarPortaEmbutida` existente.
- Validação: Testes unitários locais cobrem entrada, direção da porta padrão, portas adicionais e erros; sem persistência, integração, autorização ou validação física.

# Equipamento de entrada

Fornece sinal ao sistema. Os exemplos acordados são microfone, violão e piano. O nome considera a função do equipamento no sistema.

## Contrato estruturado do modelo futuro

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipamento_entrada",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/equipamentos/equipamento-entrada.md",
  "campos": [
    {
      "nome": "tipo",
      "tipo": "texto ou tipo a definir",
      "restricoes": "proposto; obrigatoriedade pendente; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "proposto; obrigatoriedade pendente; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "portas",
      "tipo": "lista de porta embutida",
      "restricoes": "neste recorte local inclui porta padrão com codigo PADRAO_SAIDA, nome Saída padrão e funcaoAudio saida; esses valores são identidade técnica local, não conector ou identidade física. Portas adicionais podem ser fornecidas; Classificação: configuração embutida; fonte: cadastro explícito; persistência futura pendente."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "definirPortaPadrao",
      "estado": "implementado",
      "entrada": "objeto com tipo e nome textuais não vazios, portasAdicionais opcional",
      "saida": "configuração inicial com porta padrão",
      "regras": "Retorna uma representação nova com a porta padrão local de saída primeiro, seguida por portas adicionais validadas; códigos devem ser únicos no agregado. Não infere conector nem efeito físico."
    }
  ],
  "limitacoes": "Implementação pura local de criação; não implementa classe persistente, identidade global do equipamento, exclusão, autorização, exposição ou integração física. Identificadores PADRAO_SAIDA e Saída padrão são convencões técnicas locais e não comprovam compatibilidade."
}
```

## Dados e relações em definição

| Campo ou relação | Tipo conceitual | Descrição |
| --- | --- | --- |
| `tipo` | Tipo de equipamento, representação a definir | Identifica o tipo, como microfone, violão ou piano. |
| `nome` | Texto | Nome do equipamento. |
| `portas` | Lista de objetos embutidos | Neste recorte começa com porta padrão `{codigo: PADRAO_SAIDA, nome: Saída padrão, funcaoAudio: saida}`; pode conter outras portas. |

No recorte local, `tipo` e `nome` são textos obrigatórios não vazios, preservados exatamente; identidade global, limites de tamanho, duplicidade de cadastro e persistência continuam pendentes.

## Regra acordada

O sistema criará a porta padrão automaticamente, sem exigir seu cadastro. Sua seleção poderá ficar implícita em uma interface futura ao conectar o equipamento. Para a representação local desta implementação, o código estável `PADRAO_SAIDA` e o nome `Saída padrão` são escolhidos apenas como convenção de referência no agregado, com `funcaoAudio: saida`. Não representam código universal, tipo físico de conector, compatibilidade ou direção comprovada de sinal.

### Criação local implementada

`criarEquipamentoEntrada({tipo, nome, portasAdicionais?})` é função pura. `tipo` e `nome` devem ser textos não vazios. `portasAdicionais`, quando informado, é lista de portas no formato local validado por `criarPortaEmbutida`; códigos devem ser únicos junto ao código reservado da porta padrão. A saída tem `{tipo, nome, portas}` e inicia `portas` pela porta padrão local acima. A função não muta a entrada nem cria objetos de domínio global.

## Pendências

Permanecem pendentes persistência, identidade global, política para capacidades combinadas, alterações/remoções e semântica de conectores. A convenção local do código/nome padrão pode ser revista sem alegar migração de cadastro persistido.

## Ciclo de vida comum

Decisão proposta: reter cadastro e portas embutidas junto ao equipamento entre sessões; mecanismo e esquema de persistência não estão implementados, e portas não têm ciclo independente. Estes contratos não definem estado físico detectado: quando observado em outro contexto, deve ser sincronizado após conexão/reconexão e nunca atribuído por padrão.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. `definirPortaPadrao` tem a realização pura limitada acima; demais tipos de operação, persistência, autorização, captura e comandos externos permanecem fora de escopo. Nenhuma operação é liberada por esta implementação.
