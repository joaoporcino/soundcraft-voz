---
nome: "Captura para revisão de cadastros"
resumo: "O CMD permite confirmar ou rejeitar proposta de voz pelo detalhe da sessão, mostrando frase, origem e campos reconhecidos. Ambas usam revisão transacional da passagem; confirmação mantém validação de"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: []
---
## Situação atual

- Estado: Implementada para captura manual e análise restrita.
- Integração: Captura manual identificada, serviço autenticado e passagem guiada.
- Validação: Parser e serviço HTTP com worker e mesa simulados; áudio, Whisper e equipamentos reais pendentes.


**Entrega em 20/11/2026:** o CMD corrige fonte e voz com revisão da proposta e das referências selecionadas na mesma transação; voz admite desconhecido. Os comandos anteriores permanecem disponíveis. Doze testes específicos com bancos temporários cobriram concorrência entre conexões, cancelamento e recusas; suíte Node 362/362, ESLint e verificação documental passaram. A recarga da tela foi conferida em 45 testes do menu. Não houve alteração de esquema ou backup, nem validação física. Tokens não autenticam, não comprovam estado físico e não detectam mudanças revertidas.

# Captura para revisão de cadastros

O CMD permite confirmar ou rejeitar proposta de voz pelo detalhe da sessão, mostrando frase, origem e campos reconhecidos. Ambas usam revisão transacional da passagem; confirmação mantém validação de patch. A revisão não cobre referências relacionadas, não inicia captura nem chama a mesa. Testes com banco temporário cobrem proposta incompleta, rejeição e confirmação com patch declarado; os testes da tela comum também cobrem cancelamento.

O CMD corrige proposta de voz por seleção explícita de pessoa e equipamento ou opção desconhecida, além de canal conhecido ou desconhecido. As revisões da proposta e das referências selecionadas são verificadas transacionalmente; a correção não confirma automaticamente. Testes cobrem campos parciais e alteração observada durante a seleção; cancelamento é exercitado no fluxo comum de formulários.

Na fase 4, oferecer operação explícita de captura para proposta de cadastro, separada do caminho de interpretação e execução de comandos da mesa. A captura exige sessão ativa e origem habilitada/vinculada; conserva texto reconhecido e origem sem atribuir identidade ao falante. A análise usa o parser restrito existente e registra propostas incompletas quando necessário; ausência de dados, ambiguidades e conflitos produzem esclarecimento, nunca confirmação automática. A passagem permite revisar, corrigir, confirmar ou rejeitar conforme suas regras e a confirmação não comprova patch físico.

Antes e depois da captura revalidar modo, vínculo e sessão, conexão e estado de encerramento, além de invalidar por cancelamento, abandono ou mudança de contexto. Uma resposta tardia não persiste proposta. A operação não chama provedor, não executa ferramenta nem usa a transcrição como comando. Testar com worker falso e SQLite temporário: sucesso, ambiguidade, ausência de pessoa/equipamento/patch, conflito, revisão e cancelamento durante captura, incluindo desligamento e alteração de sessão/origem. Microfone, Whisper, áudio e mesa reais ficam pendentes.

O terminal usa `voz-cadastro [ENTRADA]` após iniciar o worker, selecionar sessão e habilitar a origem. O resultado inclui a frase, origem, proposta e orientação para a passagem quando houver proposta; `cancelar` encerra sem persistir. Frases aceitas incluem `microfone amarelo para Ana`, `o mic amarelo pertence à Ana` e `Ana está com o microfone amarelo`, além do formato anterior; outras construções produzem esclarecimento sem adivinhar. O parser preserva resultados parciais e a confirmação só é possível sob as regras de caminho e patch já existentes. O vínculo esperado de entrada é revalidado na mesma transação SQLite da inserção para recusar substituição concorrente; a confirmação também revalida caminho e conflitos, mas não confirma ligação física. Após inserção não há leitura assíncrona de configuração antes da resposta; se o cliente abandonar antes de o servidor concluir a resposta, o serviço tenta descartar a proposta ainda pendente. Uma falha ao acessar o banco nessa limpeza ou uma desconexão após o envio concluído pode deixar proposta sem garantia de recebimento pelo cliente; revisão explícita continua obrigatória.

Teste de 18/11: parser, fontes e CLI físico Node 13/13, incluindo troca do vínculo entre duas conexões SQLite antes da inserção; `pytest tests/test_transcribe.py` 15/15, incluindo áudio e Whisper falsos no processo Python com saída pelo worker Node até a análise de proposta. O teste HTTP ampliado passou 1/1 fora do sandbox e cobre operação, revisão, abandono e cancelamento por pausa, queda ou troca de sessão com worker falso. A limpeza de proposta não entregue confere transacionalmente a revisão do conteúdo original e preserva propostas editadas por outra instância; teste de concorrência entre duas conexões passou. Como a revisão é baseada no conteúdo, edição revertida exatamente ao estado original não é detectada. Ruff e verificação documental passaram. Não houve captura nem mesa físicas.
