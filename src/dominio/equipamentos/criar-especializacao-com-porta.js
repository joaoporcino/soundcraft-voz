import { criarPortaEmbutida, localizarPorta } from './porta-embutida.js';

function objeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

function texto(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser texto não vazio`);
  }
  return valor;
}

/** Constrói uma representação local de especialização e valida suas portas embutidas. */
export function criarEspecializacaoComPorta(dados, portaPadrao) {
  objeto(dados, 'dados do equipamento');
  const permitidas = ['tipo', 'nome', 'portasAdicionais'];
  if (Object.keys(dados).some((chave) => !permitidas.includes(chave))) {
    throw new TypeError('dados do equipamento contém campo não permitido');
  }
  const tipo = texto(dados.tipo, 'tipo');
  const nome = texto(dados.nome, 'nome');
  if (dados.portasAdicionais !== undefined && !Array.isArray(dados.portasAdicionais)) {
    throw new TypeError('portasAdicionais deve ser lista');
  }
  const portasAdicionais = dados.portasAdicionais ?? [];
  const portas = [criarPortaEmbutida(portaPadrao), ...portasAdicionais.map(criarPortaEmbutida)];
  const equipamento = { tipo, nome, portas };
  localizarPorta(equipamento, portaPadrao.codigo);
  return equipamento;
}
