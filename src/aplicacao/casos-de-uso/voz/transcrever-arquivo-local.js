export async function transcreverArquivoLocal({ arquivo, consentimento, signal }, {
  lerAudio, transcrever, gerarSolicitacao,
}) {
  const solicitacao = gerarSolicitacao();
  if (consentimento !== true) return { estado: "recusado" };
  if (signal?.aborted) return { estado: "cancelado", solicitacao };
  let audio;
  try {
    audio = await lerAudio(arquivo, signal);
  } catch {
    return signal?.aborted ? { estado: "cancelado", solicitacao }
      : { estado: "falha", motivo: "arquivo_ilegivel", solicitacao };
  }
  if (!audio) return { estado: "falha", motivo: "audio_invalido", solicitacao };
  return transcrever({ solicitacao, audio, consentimento, signal });
}
