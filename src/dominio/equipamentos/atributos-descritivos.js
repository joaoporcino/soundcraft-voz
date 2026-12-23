function texto(limite) {
  return (valor) => typeof valor === 'string' && valor !== '' && valor.trim() === valor
    && [...valor].length <= limite && !/\p{Cc}/u.test(valor);
}

export const CONEXOES_EQUIPAMENTO = Object.freeze(['sem_fio', 'com_fio']);

/** Atributos opcionais que identificam o equipamento por descrição. */
const REGRAS = Object.freeze({
  cor: texto(40),
  conexao: (valor) => CONEXOES_EQUIPAMENTO.includes(valor),
  modelo: texto(80),
  fabricante: texto(80),
});

export const ATRIBUTOS_DESCRITIVOS = Object.freeze(Object.keys(REGRAS));

/** Devolve só os atributos informados; o primeiro inválido é recusado. Os demais campos são ignorados. */
export function validarAtributosDescritivos(dados) {
  return Object.fromEntries(ATRIBUTOS_DESCRITIVOS.filter((campo) => dados[campo] !== undefined).map((campo) => {
    if (!REGRAS[campo](dados[campo])) throw new TypeError(`atributo_invalido: ${campo}`);
    return [campo, dados[campo]];
  }));
}

/** Leitura de dados gravados: o que não atende à regra é desconhecido, sem invalidar o registro. */
export function atributosDescritivosGravados(dados) {
  return Object.fromEntries(ATRIBUTOS_DESCRITIVOS.filter((campo) => REGRAS[campo](dados[campo]))
    .map((campo) => [campo, dados[campo]]));
}
