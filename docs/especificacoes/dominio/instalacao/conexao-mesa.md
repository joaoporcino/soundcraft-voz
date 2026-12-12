---
nome: "Conexão de rede da mesa"
resumo: "Configuração operacional da conexão de uma mesa cadastrada, com endereço atualizável e identidade estável."
status: "em_construcao"
ultima_alteracao: "2026-12-12"
links_referencia: ["../mesa/equipamento-mesa.md", "../../integracoes/porta-mesa.md", "../../interfaces/cli/especificacao.md", "../../../arquitetura.md"]
---
## Situação atual

- Entregas: MESA-CONEXAO-CADASTRO

# Conexão de rede da mesa

## Vínculo e endereço

A instalação mantém uma conexão operacional por mesa ativa neste recorte. O cadastro de equipamento fornece o ID estável. São elegíveis os tipos de cadastro `mesa` e `mesa_digital`. A conexão guarda o endereço fornecido pelo operador para novas consultas. O endereço pode mudar por DHCP ou alteração do roteador. Identidade, ACL e vínculos de pessoas, etapas, canais e AUX são dados separados da configuração de conexão. Atualizar a configuração não modifica esses dados nem inicia uma conexão.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.conexao_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/instalacao/conexao-mesa.md",
  "campos": [
    {"nome": "mesa", "tipo": "identificador", "restricoes": "ID de equipamento de mesa ativo; chave da conexão"},
    {"nome": "endereco", "tipo": "texto", "restricoes": "IPv4 ou nome DNS local com porta opcional de 1 a 65535; sem URL, credencial, espaços ou caminho"},
    {"nome": "adapter", "tipo": "texto", "restricoes": "fork-fixado no M1; obrigatório"},
    {"nome": "revisao", "tipo": "inteiro", "restricoes": "começa em 1 e avança em cada gravação; na solicitação, revisão esperada 0 significa criação"}
  ],
  "referencias_entidades": ["modelo.equipamento_mesa"]
}
```

## Administração e leitura pela CLI

`instalacao conexao consultar --mesa ID` consulta o cadastro local. `instalacao conexao salvar --mesa ID --endereco ENDERECO --adapter fork-fixado --revisao N` cria ou substitui a configuração de forma atômica, com controle de revisão. A identidade do operador vem do canal administrativo local da CLI (PU-05 e PU-16). Sem operador configurado, recusar. Mesa inexistente, inativa ou de outro tipo, endereço inválido e revisão divergente impedem a gravação. A configuração cadastrada não declara capacidade de escrita na mesa.

`observar --mesa ID` seleciona a conexão cadastrada e usa o worker do fork fixado. Exige a mesma autoridade administrativa local para consultar o cadastro. Essa entrada é mutuamente exclusiva com `--endereco`; a entrada explícita preexistente conserva formato e código de saída. A saída referente ao cadastro usa o ID estável no alvo. Ausência, inatividade ou corrupção do cadastro impedem abrir a conexão. A rota de leitura não emite comandos de controle nem revalida a identidade física do equipamento pelo IP.

## Persistência e atualização do banco

A tabela versionada vincula uma revisão ao ID do equipamento por chave estrangeira. Banco novo recebe o esquema atual. A abertura normal aceita o esquema Soundcraft v2 compatível e uma leitura nele informa ausência de configuração. A primeira gravação administrativa válida migra v2 para v3 na mesma transação da inclusão, com rollback em falha. Versões e bancos alheios continuam recusados. Não há importação automática do IP do JSON, descoberta de rede nem alteração de ACL. O suporte SQLite da rota antiga de controle continua sob seu contrato próprio.
