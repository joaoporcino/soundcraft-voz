import { randomUUID } from "node:crypto";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { LIMITES_PATCH, destinoPatchValido, indicePatch } from "../../dominio/mesa/patch-mesa.js";
import { criarFonteObservacoesCanalSoundcraft } from "./soundcraft-ui-observacoes.js";

function interpretarRota(mensagem) {
  if (typeof mensagem !== "string") return undefined;
  const partes = /^SETS\^(i|hwoutaux)\.(0|[1-9]\d?)\.src\^(.*)$/u.exec(mensagem);
  if (!partes) return undefined;
  const classe = partes[1] === "i" ? "entrada" : "aux";
  const destino = Number(partes[2]) + 1;
  if (!destinoPatchValido(classe, destino)) return undefined;
  const fonte = partes[3];
  if (fonte === "" || fonte === "none") return { classe, destino, origem: null };
  const origemNativa = (classe === "entrada" ? /^hw\.(0|[1-9]\d?)$/u : /^a\.(0|[1-9]\d?)$/u).exec(fonte);
  const origem = origemNativa ? Number(origemNativa[1]) + 1 : undefined;
  return { classe, destino, ...(indicePatch(origem, LIMITES_PATCH[classe].origem) ? { origem } : {}) };
}

export function iniciarObservacaoContinuaSoundcraft({ mesa, endereco, publicar }) {
  const { conn } = new SoundcraftUI({ targetIP: endereco });
  const alvosPorIndice = new Map(Array.from({ length: 24 }, (_, i) => [i, { mesa, canal: String(i + 1) }]));
  let status = "CLOSE";
  let tentativa;
  const controle = (campo) => ({ alvo, geracao, valor, recebidoEm }) =>
    publicar({ tipo: "controle", campo, canal: Number(alvo.canal), geracao, valor, recebidoEm });
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn, alvosPorIndice, gerarGeracao: randomUUID, agora: Date.now,
    projecao: {
      abrirGeracao: (geracao) => publicar({ tipo: "geracao_aberta", geracao }),
      desconectar: (geracao) => publicar({ tipo: "geracao_encerrada", geracao }),
      receberMute: controle("mute"),
      receberFader: controle("fader"),
    },
    receberOutraMensagem(geracao, mensagem) {
      const rota = interpretarRota(mensagem);
      if (rota) publicar({ tipo: "rota", geracao, recebidoEm: Date.now(), ...rota });
    },
  });
  if (!fonte.iniciar()) throw new Error("leitura_indisponivel");
  const estados = conn.status$.subscribe(({ type }) => {
    status = type;
    clearTimeout(tentativa);
    if (type === "CLOSE") tentativa = setTimeout(() => conn.connect().catch(() => {}), 350);
  });
  conn.connect().catch(() => {});

  return async () => {
    fonte.parar();
    estados.unsubscribe();
    clearTimeout(tentativa);
    if (status === "OPEN") await conn.disconnect();
  };
}
