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

function mesaDoCadastro(banco, escolhida) {
  const mesas = banco.equipamentos.listarEquipamentos()
    .filter(({ id }) => escolhida === undefined || id === escolhida)
    .map(({ id }) => banco.conexaoMesa?.consultar(id))
    .filter((conexao) => conexao?.adapter === "fork-fixado");
  if (!mesas.length) return recusa("mesa_sem_conexao");
  if (mesas.length > 1) return recusa("mesa_ambigua");
  return mesas[0];
}

async function origemDaMesa(banco, arquivo, escolhida) {
  if (arquivo === undefined) return mesaDoCadastro(banco, escolhida);
  if (escolhida !== undefined) return recusa("escolha_config_ou_mesa");
  const { config, ...falha } = await lerConfigPiloto(arquivo);
  if (!config) return { falha };
  const { endereco } = config.mesa;
  return { config, endereco };
}

/**
 * Devolve `{ laco, config, portas, historico, encerrar }` ou `{ falha }`, que é o resultado a publicar. Nenhuma porta conecta antes
 * de uma operação a usar.
 */
export async function criarLacoVozMesa({ arquivo, mesa: escolhida, banco, ambiente, passo, registrarUso = () => {} } = {}) {
  if (!banco) return recusa("cadastros_indisponiveis");
  const limites = limitesDeVozDoAmbiente(ambiente);
  const motivo = motivoDosLimites(limites);
  if (motivo) return recusa(motivo);
  const { config, mesa: cadastrada, endereco, revisao, adapter, falha } = await origemDaMesa(banco, arquivo, escolhida);
  if (falha) return { falha };
  if (!enderecoSimulado(endereco)) return recusa("mesa_fora_da_simulacao");

  const { mesa, falha: semMesa } = config ? mesaDoEndereco(banco, endereco) : { mesa: cadastrada };
  if (semMesa) return { falha: semMesa };

  // A troca de etapa divide as portas e pode pedir outras mesas, sempre pela conexão cadastrada em loopback.
  const conexoes = { consultarConexao: (id) => (id === mesa ? { endereco } : banco.conexaoMesa?.consultar(id)) };
  const conferirConexao = config ? undefined : () => {
    try {
      const atual = banco.conexaoMesa.consultar(mesa);
      return atual?.endereco === endereco && atual.adapter === adapter && atual.revisao === revisao;
    } catch {
      return false;
    }
  };
  let escritaRecusada = false;
  let emitiu = false;
  function antesDeEnviar() {
    if (!conferirConexao()) {
      escritaRecusada = true;
      return false;
    }
    emitiu = true;
    return true;
  }
  const portas = criarComposicaoPortasMesa({ ...conexoes, conferirConexao: config ? undefined : antesDeEnviar });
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
      interpretar: (pedido, transporte) => (config ? pedido.config?.mesa.endereco === endereco : pedido.config === undefined)
        ? laco.interpretar(pedido, transporte)
        : { estado: "recusado", motivo: "configuracao_alterada" },
      async executar(comando, sinal) {
        escritaRecusada = emitiu = false;
        const resultado = await laco.executar(comando, sinal);
        return escritaRecusada && (!emitiu || resultado.estado !== "resultado_desconhecido")
          ? { ...resultado, estado: "recusado", motivo: "conexao_alterada" } : resultado;
      },
    }),
    portas, historico, conferirConexao,
    encerrar: portas.encerrar,
  };
}
