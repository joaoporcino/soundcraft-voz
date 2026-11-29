import { SoundcraftUI } from "soundcraft-ui-connection";
import { observarMesaSoundcraft } from "../../../scripts/observar-mesa-soundcraft.js";

/** Só abre transporte quando chamada explicitamente pelo script de diagnóstico. */
export function conectarSomenteParaObservacao({ endereco, indice, prazoMs }) {
  const ui = new SoundcraftUI({ targetIP: endereco });
  return observarMesaSoundcraft({
    endereco,
    indice,
    prazoMs,
    conn: ui.conn,
    abrir: () => ui.conn.connect(),
    fechar: () => ui.conn.disconnect(),
  });
}
