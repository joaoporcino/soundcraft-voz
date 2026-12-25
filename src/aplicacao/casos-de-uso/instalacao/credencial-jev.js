const NOME = 'jev';

export function consultarCredencialJev(segredos, presenteNoAmbiente) {
  try {
    const origemCredencialJev = segredos?.presente(NOME) ? 'cofre' : presenteNoAmbiente ? 'ambiente' : null;
    return { credencialJev: origemCredencialJev ? 'presente' : 'ausente', origemCredencialJev };
  } catch {
    return { credencialJev: 'indisponivel', origemCredencialJev: null };
  }
}

export function guardarCredencialJev(segredos, valor, lerAmbiente) {
  try {
    if (lerAmbiente) {
      if (segredos.presente(NOME)) return 'origem_alterada';
      valor = lerAmbiente();
      if (valor === undefined) return 'origem_alterada';
    }
    const chave = typeof valor === 'string' ? valor.trim() : '';
    if (!chave || /\p{Cc}/u.test(chave)) return 'chave_invalida';
    segredos.gravar(NOME, chave);
  } catch {
    return 'cofre_indisponivel';
  }
  try {
    return segredos.presente(NOME) ? 'salvo' : 'confirmacao_incerta';
  } catch {
    return 'confirmacao_incerta';
  }
}
