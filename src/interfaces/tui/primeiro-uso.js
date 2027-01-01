/** Passo a passo do primeiro uso: o que a voz precisa, na ordem, e a tela que resolve cada item. Só lê. */
import { createElement as h, useEffect, useState } from "react";
import { Text, useInput } from "ink";
import { Menu, mover, passoDeFoco, posicaoDigitada, Quadro, Tela, useLayout } from "./componentes.js";
import { conferirEscuta, faltasDaMesa } from "./conferencia-escuta.js";
import { useConsulta, useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";
import { nomeDoCampo } from "./escuta-texto.js";

const PRONTO = "pronto";
const FALTA = "falta";
const SEM_LEITURA = { situacao: "não verificado", detalhe: "a consulta não respondeu" };
const CONSULTANDO = { situacao: "consultando…", detalhe: "" };

const pronto = (detalhe) => ({ situacao: PRONTO, detalhe });
const falta = (detalhe) => ({ situacao: FALTA, detalhe });
const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function passoDaMesa({ conexoes }) {
  const comEndereco = conexoes.filter(({ conexao }) => conexao);
  if (!conexoes.length) return { ...falta("nenhuma mesa cadastrada"), tela: "equipamentos" };
  if (!comEndereco.length) return falta("sem endereço");
  if (comEndereco.length > 1) return falta("há mais de uma com endereço");
  const [{ simulada, conexao }] = comEndereco;
  if (faltasDaMesa(conexoes).length) return falta("para o ensaio, use 127.0.0.1:8080");
  return pronto(simulada ? "simulada: serve ao ensaio" : limpar(conexao.endereco));
}

function passoDoServico({ servico: { faltam, invalidos = [] } }) {
  const campos = faltam.escutar.filter((campo) => campo !== "credencialJev");
  if (invalidos.length) return falta(`corrigir ${invalidos.map(nomeDoCampo).join(", ")}`);
  return campos.length ? falta(campos.map(nomeDoCampo).join(", ")) : pronto("preenchido");
}

function passoDaChave({ servico: { credencialJev, origemCredencialJev } }, guardavel) {
  if (credencialJev === "indisponivel") return { situacao: "não verificado", detalhe: "o cofre do Windows não respondeu" };
  if (credencialJev === "presente") return pronto(origemCredencialJev === "ambiente" ? "vem do ambiente" : "guardada");
  return { ...falta("não guardada"), ...(guardavel && { tela: "credencial-jev" }) };
}

function passoDosMicrofones({ entradas, administrativas }, nomes) {
  const { nosMicrofones, verificado } = conferirEscuta({ entradas, administrativas, nomes });
  if (!verificado) return { situacao: "não verificado", detalhe: "não deu para listar os dispositivos" };
  return nosMicrofones.length ? falta(nosMicrofones[0].replace(/\.$/, "")) : pronto("há microfone definido");
}

/** Quem importa é quem tem microfone; sem nenhum definido, todas as pessoas ativas. */
function passoDasPermissoes(acessos, { vinculos = [] } = {}, { entradas: semPessoa = [] } = {}) {
  const comMicrofone = new Set(vinculos.map(({ pessoa }) => pessoa));
  const falantes = acessos.some(({ pessoa }) => comMicrofone.has(pessoa)) ? acessos.filter(({ pessoa }) => comMicrofone.has(pessoa)) : acessos;
  const liberadas = falantes.filter(({ regras }) => regras > 0).length;
  if (liberadas) return pronto(`${liberadas} de ${contar(falantes.length, "pessoa", "pessoas")} com permissões`);
  if (semPessoa.length) return pronto("pela entrada administrativa");
  return falantes.some(({ papeis }) => papeis.length) ? { ...falta("o perfil não tem permissões"), tela: "acessos" } : falta("ninguém tem perfil");
}

/**
 * Os passos na ordem. Cada leitura é o conteúdo lido, `null` quando a consulta não respondeu e `undefined` enquanto
 * não chega.
 */
export function montarPassos({ configuracoes, pessoas, entradas, administrativas, acessos, evento, guardavel = false }) {
  const ler = (lido, montar) => (lido === undefined ? CONSULTANDO : lido === null ? SEM_LEITURA : montar(lido));
  const nomes = new Map((pessoas ?? []).map(({ id, nome }) => [id, nome]));
  const ativas = (pessoas ?? []).filter(({ ativa }) => ativa !== false).length;
  return [
    { chave: "mesa", rotulo: "Mesa e endereço", tela: "configuracao", descricao: "Qual mesa a escuta usa e onde ela está na rede.",
      ...ler(configuracoes, passoDaMesa) },
    { chave: "pessoas", rotulo: "Pessoas", tela: "pessoas", descricao: "Quem vai falar com o sistema.",
      ...ler(pessoas, () => (ativas ? pronto(contar(ativas, "pessoa", "pessoas")) : falta("nenhuma cadastrada"))) },
    { chave: "microfones", rotulo: "Microfones", tela: "voz", descricao: "De qual entrada do computador vem a voz de cada pessoa.",
      ...ler(administrativas === undefined ? undefined : entradas, (lidas) => passoDosMicrofones({ entradas: lidas, administrativas }, nomes)) },
    { chave: "permissoes", rotulo: "Permissões", tela: "perfis-pessoas", descricao: "O perfil de cada pessoa. Num evento escolhido, vale o perfil da participação.",
      ...ler(entradas === undefined || administrativas === undefined ? undefined : acessos,
        (lidos) => passoDasPermissoes(lidos, entradas ?? undefined, administrativas ?? undefined)) },
    { chave: "servico", rotulo: "Serviço de voz", tela: "servico-voz", descricao: "Python, modelo de transcrição e limites.",
      ...ler(configuracoes, passoDoServico) },
    { chave: "chave", rotulo: "Chave do Jev", tela: "configuracao", descricao: "O intérprete dos pedidos. O uso é pago.",
      ...ler(configuracoes, (lidas) => passoDaChave(lidas, guardavel)) },
    { chave: "evento", rotulo: "Evento", tela: "evento-atual", opcional: true, descricao: "Com um evento escolhido, valem as pessoas e os equipamentos dele.",
      ...ler(evento, ({ origem, evento: atual }) => (origem === "padrao" || !atual
        ? { situacao: "opcional", detalhe: "nenhum: vale o padrão" } : pronto(limpar(atual.nome ?? atual.id)))) },
  ];
}

/** Do que o início já consultou: só afirma que falta, nunca que está pronto. */
export function haPassosPorFazer({ configuracoes, pessoas }) {
  return Boolean((pessoas && !pessoas.length) || (configuracoes
    && (!configuracoes.conexoes.some(({ conexao }) => conexao) || configuracoes.servico?.faltam?.escutar.length)));
}

/** `lida` é a resposta, `null` quando a consulta falta ou não respondeu e `undefined` enquanto não chega. */
function useLeitura(id, estado = "lido") {
  const existe = Boolean(useOperacoes().operacao(id));
  const { resposta, recarregar } = useConsulta(existe ? id : undefined, {});
  return { recarregar, lida: !existe ? null : resposta && (resposta.estado === estado ? resposta : null) };
}

/** O perfil habitual de cada pessoa ativa e quantas regras ele dá. `null` se alguma consulta não respondeu. */
function useAcessos(pessoas, versao) {
  const { porta, operacao } = useOperacoes();
  const [acessos, setAcessos] = useState();
  useEffect(() => {
    let fechada = false;
    setAcessos(undefined);
    const consultar = async (id, parametros, estado) => {
      const resposta = await porta.despachar(id, parametros, { carregamentoDeTela: true });
      if (resposta?.estado !== estado) throw new Error(id);
      return resposta;
    };
    async function ler() {
      if (!pessoas || !operacao("pessoa_consultar") || !operacao("acl_consultar")) return pessoas === undefined ? undefined : null;
      const fichas = await Promise.all(pessoas.filter(({ ativa }) => ativa !== false)
        .map(async ({ id }) => ({ pessoa: id, papeis: (await consultar("pessoa_consultar", { id }, "lido")).pessoa.papeis })));
      const regras = new Map(await Promise.all([...new Set(fichas.flatMap(({ papeis }) => papeis))]
        .map(async (papel) => [papel, (await consultar("acl_consultar", { papel }, "consultado")).regras.length])));
      return fichas.map((ficha) => ({ ...ficha, regras: ficha.papeis.reduce((soma, papel) => soma + regras.get(papel), 0) }));
    }
    ler().catch(() => null).then((lidos) => { if (!fechada) setAcessos(lidos); });
    return () => { fechada = true; };
  }, [porta, operacao, pessoas, versao]);
  return acessos;
}

function PrimeiroUso({ ativo, visao, aviso, lembrar, abrir, voltar }) {
  const { porta } = useOperacoes();
  const { linhas, moldura } = useLayout();
  const [versao, setVersao] = useState(0);
  const configuracoes = useLeitura("instalacao_configuracoes_consultar");
  const pessoas = useLeitura("pessoa_listar");
  const entradas = useLeitura("entrada_computador_consultar");
  const administrativas = useLeitura("entrada_administrativa_consultar");
  const evento = useLeitura("evento_atual", "recuperado");
  const passos = montarPassos({
    configuracoes: configuracoes.lida && configuracoes.lida.configuracoes, pessoas: pessoas.lida && pessoas.lida.pessoas,
    entradas: entradas.lida, administrativas: administrativas.lida, evento: evento.lida,
    acessos: useAcessos(pessoas.lida && pessoas.lida.pessoas, versao), guardavel: Boolean(porta.guardarCredencialJev),
  });
  const obrigatorios = passos.filter(({ opcional }) => !opcional);
  const prontos = obrigatorios.filter(({ situacao }) => situacao === PRONTO).length;
  const completo = prontos === obrigatorios.length;
  const consultando = passos.some(({ situacao }) => situacao === CONSULTANDO.situacao);
  const itens = [...passos, { chave: "experimentar", rotulo: "Experimentar", tela: "servico-voz-escuta", situacao: "", detalhe: completo ? "abre o painel de escuta" : "depois dos outros passos",
    descricao: "O painel só começa a ouvir quando você confirma lá." }]
    .map((item, i) => ({ ...item, colunas: [`${i + 1}. ${item.rotulo}`, item.situacao, item.detalhe] }));
  const lembrado = itens.findIndex(({ chave }) => chave === visao.selecionado);
  const cursor = lembrado >= 0 ? lembrado : consultando ? 0
    : Math.max(0, completo ? itens.length - 1 : itens.findIndex(({ situacao }) => situacao === FALTA));

  function acionar(posicao) {
    const { chave, tela } = itens[posicao];
    lembrar({ selecionado: chave });
    const { origemCredencialJev } = configuracoes.lida?.configuracoes.servico ?? {};
    abrir(tela, tela === "credencial-jev" ? { migrar: origemCredencialJev === "ambiente" } : undefined);
  }
  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    const passo = passoDeFoco(tecla);
    if (passo) return lembrar(({ selecionado }) => {
      const atual = itens.findIndex(({ chave }) => chave === selecionado);
      return { selecionado: itens[mover(atual >= 0 ? atual : cursor, passo, itens.length)].chave };
    });
    if (entrada === "r") {
      setVersao((atual) => atual + 1);
      for (const consulta of [configuracoes, pessoas, entradas, administrativas, evento]) consulta.recarregar();
      return undefined;
    }
    const posicao = posicaoDigitada(entrada, itens.length);
    if (posicao >= 0) return acionar(posicao);
    return tecla.return ? acionar(cursor) : undefined;
  }, { isActive: ativo });

  return h(Tela, { teclas: "Setas: mover · Enter ou número: abrir · r: conferir de novo · Esc: voltar", mensagens: [aviso] },
    h(Quadro, { titulo: "PRIMEIRO USO" },
      h(Text, { wrap: "truncate-end" }, `${prontos} de ${obrigatorios.length} passos prontos.${completo ? " Já dá para experimentar." : ""}`),
      h(Menu, { itens, cursor, linhas: Math.max(3, linhas - (moldura ? 11 : 8)) })));
}

export const TELAS_PRIMEIRO_USO = Object.freeze({ "primeiro-uso": PrimeiroUso });
