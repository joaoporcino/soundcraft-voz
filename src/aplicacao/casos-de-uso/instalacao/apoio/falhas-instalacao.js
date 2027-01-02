/** O que a pessoa pode fazer em cada causa que os adapters da instalação reconhecem. */
const ORIENTACOES = Object.freeze({
  em_uso: "Há arquivos em uso. Feche o terminal administrativo, a escuta e este instalador; depois abra instalar.cmd de novo.",
  sem_rede: "Não foi possível baixar os arquivos. Confira a internet e tente de novo.",
  download_recusado: "O servidor recusou o download. Tente de novo mais tarde.",
  sem_espaco: "Falta espaço em disco. Libere espaço e tente de novo.",
  sem_permissao: "O Windows negou o acesso a um arquivo. Confira a permissão da pasta e se algum programa do projeto está aberto.",
  sem_cadastro: "Crie primeiro o cadastro da instalação. Abra instalar.cmd de novo para voltar a esse passo.",
  sem_python: "Instale o Python 3.12 em https://www.python.org/downloads/ e tente de novo. Se ele continuar faltando, feche esta janela e abra instalar.cmd outra vez.",
});

/** A causa vira orientação; sem causa conhecida, vale a mensagem do passo. O arquivo de detalhes só é citado se existir. */
export function orientarFalha(falha, padrao, detalhes) {
  const orientacao = ORIENTACOES[falha?.causa] ?? padrao;
  return detalhes ? `${orientacao} Detalhes em ${detalhes}` : orientacao;
}

export const SEM_PYTHON = ORIENTACOES.sem_python;
