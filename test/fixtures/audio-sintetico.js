/** Áudio sintético de 16 kHz mono: cada fala tem uma amplitude própria, que o motor falso traduz em texto. */
export const TAXA = 16_000;

export function pcm(ms, amplitude = 0) {
  const audio = Buffer.alloc((TAXA * ms) / 1000 * 2);
  for (let i = 0; i < audio.length; i += 2) audio.writeInt16LE((i / 2) % 2 ? -amplitude : amplitude, i);
  return audio;
}

export const fala = (amplitude, ms = 500) => Buffer.concat([pcm(300), pcm(ms, amplitude), pcm(800)]);

export function wav(dados) {
  const arquivo = Buffer.alloc(44 + dados.length);
  arquivo.write("RIFF", 0);
  arquivo.writeUInt32LE(36 + dados.length, 4);
  arquivo.write("WAVEfmt ", 8);
  arquivo.writeUInt32LE(16, 16);
  arquivo.writeUInt16LE(1, 20);
  arquivo.writeUInt16LE(1, 22);
  arquivo.writeUInt32LE(TAXA, 24);
  arquivo.writeUInt32LE(TAXA * 2, 28);
  arquivo.writeUInt16LE(2, 32);
  arquivo.writeUInt16LE(16, 34);
  arquivo.write("data", 36);
  arquivo.writeUInt32LE(dados.length, 40);
  dados.copy(arquivo, 44);
  return arquivo;
}

/** Amplitude da fala contida no PCM: o maior valor absoluto. */
export function amplitudeDe(dados) {
  const audio = Buffer.from(dados);
  let maior = 0;
  for (let i = 0; i + 1 < audio.length; i += 2) maior = Math.max(maior, Math.abs(audio.readInt16LE(i)));
  return maior;
}
