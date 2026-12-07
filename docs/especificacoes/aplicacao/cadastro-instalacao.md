---
nome: "Cadastro local da instalação"
resumo: "Contrato de registro e consulta da topologia cadastrada da instalação em repositório JSON."
status: "em_construcao"
ultima_alteracao: "2026-12-07"
links_referencia: ["../dominio/instalacao/conexao-portas.md", "../dominio/mesa/roteamento-mesa.md", "../interfaces/cli/especificacao.md"]
---

## Situação atual

- Entregas: CADASTRO-INSTALACAO-JSON

# Cadastro local da instalação

## Objetivo

Registrar e consultar um levantamento de instalação, incluindo mesa, equipamentos, conexões e pendências. Os casos de uso trabalham com uma porta de repositório. A composição local usa arquivo JSON.

## Contrato do documento

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.cadastro_instalacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/cadastro-instalacao.md",
  "campos": [
    {"nome": "formato", "tipo": "texto", "restricoes": "Obrigatório. Valor soundcraft.cadastro_instalacao.v1."},
    {"nome": "estado", "tipo": "texto", "restricoes": "Obrigatório. Nesta versão, levantamento informado pelo operador."},
    {"nome": "mesa", "tipo": "objeto", "restricoes": "Obrigatório. id, tipo, marca e modelo são textos não vazios. portas e saidasLogicas são listas com id único em cada lista. Cada porta e saída tem tipo textual."},
    {"nome": "equipamentos", "tipo": "lista", "restricoes": "Obrigatória. Cada item tem id único, nome e tipo. portas é opcional e deve conter id único por equipamento. vias é opcional e usa número positivo único e referências pontoPalco e pontoLadoMesa às portas do próprio equipamento."},
    {"nome": "conexoesPortas", "tipo": "lista", "restricoes": "Obrigatória. extremidadeA e extremidadeB referenciam portas existentes por equipamento e porta. Um par de extremidades distintas só pode aparecer uma vez, em qualquer ordem. sentidoSinal informado deve usar A_para_B, B_para_A, bidirecional ou desconhecido."},
    {"nome": "fontesNoMixer", "tipo": "lista", "restricoes": "Obrigatória. Cada item referencia equipamento cadastrado e contém canaisMesaInformados com um ou mais inteiros positivos distintos. origemDoPatch pode permanecer nula."},
    {"nome": "retornosDeOuvido", "tipo": "lista", "restricoes": "Obrigatória. Cada item referencia uma medusa e uma via existente. O par medusa e via é único. saidaLogicaMesa e portaFisicaMesa referenciam saídas da mesa ou são nulas quando desconhecidas."},
    {"nome": "musicos", "tipo": "lista", "restricoes": "Opcional. Pessoas cadastradas localmente. Ausência equivale a lista vazia."},
    {"nome": "escolhasRetorno", "tipo": "lista", "restricoes": "Opcional. Escolha atual de equipamento e via por músico. Ausência equivale a lista vazia."},
    {"nome": "referencias", "tipo": "objeto", "restricoes": "Opcional. Informações documentais fornecidas pelo operador."},
    {"nome": "pendencias", "tipo": "lista", "restricoes": "Opcional. Itens com assunto e confirmar em texto."}
  ],
  "referencias_entidades": ["modelo.equipamento_mesa", "modelo.conexao_portas"]
}
```

O documento guarda dados cadastrados. Campos de roteamento não informados podem permanecer pendentes. A consulta preserva campos descritivos adicionais e continua disponível com a mesa desconectada.

As coleções opcionais `musicos` e `escolhasRetorno` seguem o [contrato de escolha local](escolha-retorno-local.md).

## Operações locais

A composição seleciona o repositório local da instalação. O caminho padrão é `dados/instalacao.local.json` relativo à raiz da aplicação. Os comandos aceitam `--repositorio CAMINHO` para selecionar outro arquivo na invocação. A pasta do destino deve existir.

`instalacao registrar --arquivo ORIGEM` lê e valida o JSON de origem, depois chama `registrar(cadastro)` no repositório selecionado. Cada destino guarda um documento. A publicação de um documento completo usa ligação exclusiva no mesmo sistema de arquivos. Destino existente, inclusive sob registro concorrente, é recusado com `cadastro_ja_existe`.

`instalacao ler` chama `ler()` e valida o documento retornado. `instalacao opcoes-retorno` usa a mesma leitura validada e publica `estado: lido`, `mesa` (ID), `equipamentos` (ID, nome e tipo), `fontes` (ID e nome do equipamento e canais de mesa informados) e `retornos` (medusa, via, saída lógica, porta física e situação). A situação é `mapeado` quando ambos os pontos da mesa estão resolvidos no cadastro. Nos demais casos, é `mapeamento_pendente` e mantém os valores desconhecidos como nulos. A consulta oferece dados para a escolha de retorno pelo operador local. O mapeamento cadastrado não concede permissão nem comprova sinal na mesa.

Em caso de sucesso, o registro retorna `{estado: registrado, mesa}` com o ID da mesa, e a leitura completa retorna `{estado: lido, cadastro}`. A autorização dos comandos segue o contexto de execução local do despachante. Resultados de falha incluem `cadastro_ausente`, `arquivo_ilegivel`, `json_invalido`, `cadastro_invalido`, `cadastro_ja_existe` e `falha_gravacao`. `cadastro_invalido` inclui o caminho do campo ou item recusado. Os códigos de saída seguem a convenção da CLI.

## Critérios de aceite

- Registrar e ler pelo executável com o mesmo repositório e obter o cadastro de volta, incluindo referências e pendências.
- Recusar documento malformado, referência inexistente e cadastro duplicado. Dois registros concorrentes ao mesmo destino publicam um único documento completo.
- Registrar e consultar opções sem informar repositório em cada comando. A consulta resolve as fontes a partir dos equipamentos e distingue um retorno mapeado de outro com patch pendente.
