const NOME = 'jev';

export function consultarCredencialJev(segredos, presenteNoAmbiente) {
  try {
    const origemCredencialJev = segredos?.presente(NOME) ? 'cofre' : presenteNoAmbiente ? 'ambiente' : null;
    return { credencialJev: origemCredencialJev ? 'presente' : 'ausente', origemCredencialJev };
  } catch {
    return { credencialJev: 'indisponivel', origemCredencialJev: null };
  }
}

export function guardarCredencialJev(segredos, valor) {
  if (typeof valor !== 'string' || !valor.trim() || /\p{Cc}/u.test(valor)) return 'chave_invalida';
  try {
    segredos.gravar(NOME, valor);
    return segredos.presente(NOME) ? 'salvo' : 'cofre_indisponivel';
  } catch {
    return 'cofre_indisponivel';
  }
}
