import {
  alterarEscolhas, criarConsentimento, escolhasPadrao, permiteModo, revogarConsentimento,
} from "../dominio/analise/escolhas-registro-voz.js";
import { incrementar } from "./cadastros-json.js";

const agoraUtc = () => new Date().toISOString();
const escolhasDe = ({ registroVoz }) => registroVoz?.escolhas ?? escolhasPadrao();
const consentimentosDe = ({ registroVoz }) => registroVoz?.consentimentos ?? [];

function trocar(banco, consentimento) {
  banco.registroVoz = { ...banco.registroVoz,
    consentimentos: [...consentimentosDe(banco).filter(({ pessoa }) => pessoa !== consentimento.pessoa), consentimento] };
}

/** Escolhas e consentimentos da voz no banco local; os padrões valem sem gravar o documento. */
export function criarRegistroVozJson(ler, alterar) {
  return Object.freeze({
    consultar: () => ler(escolhasDe),
    definir: (valores) => alterar((banco) => {
      const atual = escolhasDe(banco);
      const proxima = alterarEscolhas(atual, valores);
      if (proxima === atual) return { estado: "inalterado", escolhas: atual };
      const escolhas = { ...proxima, revisao: incrementar(atual.revisao) };
      banco.registroVoz = { ...banco.registroVoz, escolhas };
      return { estado: "escolhas_salvas", escolhas };
    }),
    consentimentos: () => ler(consentimentosDe),
    consentir: ({ pessoa, modos, maiorDeIdade, registradoPor }) => alterar((banco) => {
      if (!banco.pessoas.some(({ id }) => id === pessoa) || banco.pessoasInativas.includes(pessoa)) {
        throw new RangeError("pessoa_nao_encontrada_ou_inativa");
      }
      const consentimento = criarConsentimento({ pessoa, modos, maiorDeIdade, registradoPor, em: agoraUtc() });
      trocar(banco, consentimento);
      return { estado: "consentimento_salvo", consentimento };
    }),
    revogar: ({ pessoa }) => alterar((banco) => {
      const atual = consentimentosDe(banco).find((item) => item.pessoa === pessoa);
      if (!atual) throw new RangeError("consentimento_nao_encontrado");
      if (atual.revogadoEm !== undefined) return { estado: "inalterado", consentimento: atual };
      const consentimento = revogarConsentimento(atual, agoraUtc());
      trocar(banco, consentimento);
      return { estado: "revogado", consentimento };
    }),
    /** `revogado` manda apagar; quem está inativo ou não concordou com este modo só não é gravado. */
    situacao: (pessoa, modo) => ler((banco) => {
      const consentimento = consentimentosDe(banco).find((item) => item.pessoa === pessoa);
      if (consentimento?.revogadoEm !== undefined) return "revogado";
      return permiteModo(consentimento, modo) && !banco.pessoasInativas.includes(pessoa) ? "permitido" : "suspenso";
    }),
  });
}
