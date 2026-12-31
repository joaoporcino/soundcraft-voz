const ADAPTER_M1 = "fork-fixado";

function hostValido(host) {
  if (/^[0-9.]+$/.test(host)) {
    const partes = host.split(".");
    return partes.length === 4 && partes.every((parte) => /^(0|[1-9]\d{0,2})$/.test(parte) && Number(parte) <= 255);
  }
  return host.split(".").every((rotulo) =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(rotulo));
}

export function validarParametrosConexaoMesa({ mesa, endereco, adapter, revisao } = {}) {
  if (typeof mesa !== "string" || !mesa.trim() || mesa.trim() !== mesa || mesa.length > 64) {
    throw new TypeError("mesa_invalida");
  }
  const partes = typeof endereco === "string" && endereco.length <= 253 && endereco.trim() === endereco
    ? /^([a-z\d.-]+)(?::([1-9]\d{0,4}))?$/i.exec(endereco) : null;
  if (!partes || !hostValido(partes[1]) || Number(partes[2]) > 65535) {
    throw new TypeError("endereco_invalido");
  }
  if (adapter !== ADAPTER_M1) throw new TypeError("adapter_invalido");
  if (!Number.isSafeInteger(revisao) || revisao < 0) throw new TypeError("revisao_invalida");
  return { mesa, endereco, adapter, revisao };
}

/** O endereço é deste computador: nele só o simulador atende, e a escuta o recusa. */
export function ehEnderecoDesteComputador(endereco) {
  const host = endereco.split(":")[0].toLowerCase().replace(/\.$/, "");
  return /^127(?:\.\d{1,3}){3}$/.test(host) || host === "localhost" || host.endsWith(".localhost");
}

export function ehEquipamentoMesa(equipamento) {
  return equipamento?.tipo === "mesa" || equipamento?.tipo === "mesa_digital";
}
