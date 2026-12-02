---
nome: "Especificações de adapters"
resumo: "Organização das especificações de integrações concretas e suas relações com portas compartilhadas."
status: "em_construcao"
ultima_alteracao: "2026-11-26"
links_referencia: ["../../../arquitetura.md", "../../../plano-de-execucao.md", "../capacidade-mesa.md", "../capturador-audio.md", "../../harness-interpretacao.md", "../../../historico/sistema-anterior/especificacoes/integracao-jev.md"]
---
## Situação atual

- Estado: índice documental criado; as especificações individuais Jev e Soundcraft Ui estão em construção.
- Integração: os contratos compartilhados permanecem nas especificações de integração e do harness; esta pasta reúne adapters concretos quando forem especificados.
- Validação: organização documental; não comprova que um adapter ou recurso está implementado ou funciona em serviço ou equipamento real.

# Adapters

Um adapter traduz uma porta compartilhada para um serviço, dispositivo ou tecnologia concreta. Ele não substitui entidade de domínio, caso de uso, autorização ou confirmação. Configuração persistida pode ter contrato próprio quando necessária; isso não transforma o adapter executável em entidade de domínio.

Para cada adapter documentado aqui, identificar a porta compartilhada, responsabilidade e direção dos dados, implementação ou proposta, versões, operações e capacidades suportadas ou desconhecidas, mapeamentos, configuração e credenciais sem registrar segredos, falhas e cancelamento, validações e fontes. Diferenciar sempre documentação do fornecedor, comportamento implementado, testes simulados e evidência real. Não declarar suporte apenas porque o produto ou a API o descrevem.

## Referências existentes

- **LLM:** [adapter Jev](jev.md) e [harness comum](../../harness-interpretacao.md) descrevem a direção proposta. A [integração Jev atual](../../../historico/sistema-anterior/especificacoes/integracao-jev.md) descreve a implementação parcial existente; ela não é uma especificação concluída do adapter futuro.
- **Mesa:** [adapter Soundcraft Ui](soundcraft-ui.md) descreve a proposta com fork independente; a [porta de mesa](../porta-mesa.md) e a [capacidade e suporte do adapter](../capacidade-mesa.md) descrevem contratos comuns propostos.
- **Áudio:** [interface de captura](../capturador-audio.md) e [porta de transcrição](../transcritor-audio.md) são propostas distintas. O [adapter Whisper local](whisper.md) descreve o adapter futuro e as evidências do worker atual; adapters locais e remotos de captura ainda precisam ser especificados e validados.

Novas integrações devem referenciar o contrato comum e ter sua documentação própria nesta pasta quando houver informação suficiente. A organização de diretórios do código futuro ainda não está decidida; esta pasta não move nem altera a implementação existente.
