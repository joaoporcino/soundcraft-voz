/**
 * Composição do pedido de som por voz pelo laço, para o teste de voz e o residente. Somente mesa simulada em loopback: a
 * recusa acontece antes de abrir a captura e de chamar o provedor. O ator é a pessoa da entrada de áudio.
 */
import { criarLacoVozPiloto } from "./voz-piloto.js";
import { lerConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { enderecoSimulado } from "./mesa-operacoes.js";
import { criarComposicaoPortasMesa } from "./portas-mesa.js";
import { limitesDeVozDoAmbiente } from "./voz-cadastro.js";

const LIMITE_BYTES = 65536;
const recusa = (motivo) => ({ falha: { estado: "recusado", motivo } });

/** Máximo de ações e confiança mínima (PU-30) não têm padrão. Os limiares Noul são só do cadastro. */
function motivoDosLimites({ confiancaMinima, maximoAcoes }) {
  if (confiancaMinima === undefined || maximoAcoes === undefined) return "limites_de_voz_ausentes";
  const validos = confiancaMinima >= 0 && confiancaMinima <= 1
    && Number.isSafeInteger(maximoAcoes) && maximoAcoes >= 1;
  return validos ? null : "limites_de_voz_invalidos";
}

/** A mesa cadastrada com a conexão no endereço do piloto dá o ID; sem nenhuma, vale o próprio endereço. */
function mesaDoEndereco(banco, endereco) {
  const equipamentos = banco.equipamentos.listarEquipamentos({ incluirInativos: true });
  const mesas = equipamentos
    .filter(({ id }) => banco.conexaoMesa?.consultar(id)?.endereco === endereco);
  if (mesas.length > 1) return recusa("mesa_ambigua");
  if (!mesas.length && equipamentos.some(({ id }) => id === endereco)) return recusa("mesa_ambigua");
  return { mesa: mesas[0]?.id ?? endereco };
}

/**
 * Devolve `{ laco, config, portas, historico, encerrar }` ou `{ falha }`, que é o resultado a publicar. Nenhuma porta conecta antes
 * de uma operação a usar.
 */
export async function criarLacoVozMesa({ arquivo, banco, ambiente, passo, registrarUso = () => {} } = {}) {
  if (!banco) return recusa("cadastros_indisponiveis");
  const limites = limitesDeVozDoAmbiente(ambiente);
  const motivo = motivoDosLimites(limites);
  if (motivo) return recusa(motivo);
  const { config, ...falha } = await lerConfigPiloto(arquivo);
  if (!config) return { falha };
  const { endereco } = config.mesa;
  if (!enderecoSimulado(endereco)) return recusa("mesa_fora_da_simulacao");
  const { mesa, falha: semMesa } = mesaDoEndereco(banco, endereco);
  if (semMesa) return { falha: semMesa };

  // A mesa do piloto vale no endereço conferido acima. As demais só são pedidas pela troca de etapa do cadastro, que
  // divide estas portas, e usam a conexão cadastrada; a porta recusa fora do loopback.
  const conexoes = { consultarConexao: (id) => (id === mesa ? { endereco } : banco.conexaoMesa?.consultar(id)) };
  const portas = criarComposicaoPortasMesa(conexoes);
  const { mesaOperacoes: operacoes, processamentos } = portas;
  const historico = new Map();
  const laco = criarLacoVozPiloto({
    banco, mesa: operacoes, processamentos, registrarUso, limiteBytes: LIMITE_BYTES,
    maximoAcoes: limites.maximoAcoes, confiancaMinima: limites.confiancaMinima, passo, mesaId: mesa, historico,
  });
  return {
    config,
    laco: Object.freeze({
      // O arquivo pode mudar durante a captura: o endereço interpretado tem de ser o conferido.
      interpretar: (pedido, transporte) => (pedido.config.mesa.endereco === endereco
        ? laco.interpretar(pedido, transporte)
        : { estado: "recusado", motivo: "configuracao_alterada" }),
      executar: laco.executar,
    }),
    portas, historico,
    encerrar: portas.encerrar,
  };
}
