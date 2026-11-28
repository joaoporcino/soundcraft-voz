---
nome: "Equalizador gráfico"
resumo: "Contrato proposto para EQ gráfico associado a saída ou outro ponto suportado pela mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["equalizador.md", "../saida-digital.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf"]
---
## Situação atual

- Estado: Modelo proposto; não implementado.
- Integração: Associado a uma saída digital quando a mesa o suporta; outros pontos possíveis dependem do equipamento.
- Validação: Manual Ui24R v1.0 e imagem da interface fornecida pelo usuário; sem teste físico nesta revisão.

# Equalizador gráfico

O EQ gráfico mantém bandas de frequência fixa com ganho ajustável; não é apenas a visualização da curva de um EQ paramétrico. O [manual Ui24R v1.0, seção 5.3](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) descreve 31 bandas para master e auxiliares. Na imagem fornecida, a saída AUX 1 mostra bandas e seus ganhos. Frequências, quantidade, faixas e disponibilidade em outras mesas não são universais.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equalizador_grafico",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/processamentos/equalizador-grafico.md",
  "campos": [
    {
      "nome": "ativo",
      "tipo": "booleano",
      "restricoes": "quando observado e suportado; desconhecido nao significa desativado; Classificação: configuração de ativação do processamento; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "bandas",
      "tipo": "lista de objetos embutidos",
      "restricoes": "frequencias fixas e quantidade conforme mesa; identidade e ordenacao pendentes; Classificação: parâmetro de configuração (bandas); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual.",
      "campos": [
        {
          "nome": "frequenciaHz",
          "tipo": "numero",
          "restricoes": "frequencia fixa da banda em Hz; valores suportados dependem da mesa; Classificação: parâmetro de configuração (frequência da banda); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
        },
        {
          "nome": "ganhoDb",
          "tipo": "numero",
          "restricoes": "ganho da banda em dB; faixa e precisao dependem da mesa; Classificação: parâmetro de configuração (ganho da banda); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
        }
      ]
    }
  ],
  "referencias_entidades": [
    "modelo.saida_digital"
  ],
  "operacoes": [
    {
      "nome": "configurarBanda",
      "estado": "proposto_incompleto",
      "entrada": "identificador de banda, ganho e capacidades conhecidas",
      "saida": "configuração proposta ou recusa",
      "regras": "Faixas e quantidade dependem da mesa; equalizador gráfico é distinto da visualização da curva paramétrica."
    },
    {
      "nome": "ativar",
      "estado": "proposto_incompleto",
      "entrada": "estado pretendido ativo; estado observado atual, se disponível, como contexto",
      "saida": "proposta de alteração para ativo ou recusa",
      "regras": "Produz uma proposta de alteração sem modificar o estado observado da entidade nem enviar comando. A representação separada do estado pretendido, o significado de bypass e as pré-condições dependem do processamento e permanecem pendentes."
    },
    {
      "nome": "desativar",
      "estado": "proposto_incompleto",
      "entrada": "estado pretendido inativo; estado observado atual, se disponível, como contexto",
      "saida": "proposta de alteração para inativo ou recusa",
      "regras": "Produz uma proposta de alteração sem modificar o estado observado da entidade nem enviar comando. A representação separada do estado pretendido, o significado de bypass e as pré-condições dependem do processamento e permanecem pendentes."
    }
  ],
  "limitacoes": "Proposta nao implementada; faixa, formato, parametros e disponibilidade dependem da mesa e precisam ser verificados. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Regras e limites

A saída mantém referência ao EQ quando houver suporte. As bandas são embutidas no EQ; operação de alterar seu ganho requer capacidade, autorização e validação de limites. Ativação, bypass, quantidade, frequência e limites dependem do equipamento. Ausência de valor não significa zero ou desativado. Representação executável, referência e identificação da banda, persistência, precisão, alterações concorrentes e confirmação de estado permanecem pendentes.

A edição local do manual apresenta divergência: §1.3, p.9 do PDF, menciona 32 bandas, enquanto §1.0, p.4, e §5.3, p.55, mencionam 31. O [manual oficial Ui24R em inglês v1.0](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), §§1.3 e 5.3, também descreve 31. Essas referências não confirmam o firmware efetivo; quantidade e frequências devem vir de capacidade verificável, sem fixar um valor universal. A divergência e suas fontes constam da [matriz](../../../aplicacao/matriz-funcoes-ui24r.md).

Cada banda embutida é tratada no contexto do equalizador por `configurarBanda`. Nenhum método ou cadastro independente de banda gráfica foi definido nesta revisão; identidade, quantidade e valores disponíveis dependem da capacidade da mesa. Esse objeto não é automaticamente o mesmo contrato de uma banda paramétrica.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 5.3; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
