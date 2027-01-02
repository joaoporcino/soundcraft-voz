/**
 * A composição resolve o destino e entrega as portas ao laço. O ator é a pessoa da entrada de áudio.
 */
import { criarLacoVozPiloto } from "./voz-piloto.js";
import { lerConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { enderecoSimulado } from "./mesa-operacoes.js";
import { criarPortasDaSimulacao } from "./portas-mesa.js";
import { criarLeituraMesaVoz } from "./leitura-mesa-voz.js";
import { limitesDeVozDoAmbiente } from "./voz-cadastro.js";
import { duvida } from "../dominio/voz/motivo-de-duvida.js";
import { motivoDosLimitesDeVoz } from "../dominio/voz/configuracao-servico-voz.js";

const LIMITE_BYTES = 65536;
const recusa = (motivo) => ({ falha: { estado: "recusado", motivo } });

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
  if (!enderecoSimulado(endereco)) return recusa("mesa_fora_da_simulacao");
  return { config, endereco };
}

/**
 * Devolve `{ laco, config, portas, historico, encerrar }` ou `{ falha }`, que é o resultado a publicar. Nenhuma porta conecta antes
 * de uma operação a usar.
 */
export async function criarLacoVozMesa({
  arquivo, mesa: escolhida, banco, ambiente, limites = limitesDeVozDoAmbiente(ambiente), passo, limitesNivel, registrarUso = () => {},
  montarPortas = criarPortasDaSimulacao,
} = {}) {
  if (!banco) return recusa("cadastros_indisponiveis");
  const motivo = motivoDosLimitesDeVoz(limites, false);
  if (motivo) return recusa(motivo);
  const { config, mesa: cadastrada, endereco, revisao, adapter, falha } = await origemDaMesa(banco, arquivo, escolhida);
  if (falha) return { falha };

  const { mesa, falha: semMesa } = config ? mesaDoEndereco(banco, endereco) : { mesa: cadastrada };
  if (semMesa) return { falha: semMesa };

  const consultarConexao = (id) => (id === mesa ? { endereco } : banco.conexaoMesa?.consultar(id));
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
  const portas = montarPortas({
    mesa, endereco, consultarConexao, conferirConexao, antesDeEnviar: config ? undefined : antesDeEnviar,
  });
  if (portas.falha) return portas;
  const { mesaOperacoes: operacoes, processamentos } = portas;
  const historico = new Map();
  const laco = criarLacoVozPiloto({
    banco, mesa: operacoes, processamentos, registrarUso, limiteBytes: LIMITE_BYTES,
    confiancaMinima: limites.confiancaMinima, passo, mesaId: mesa, historico, limitesNivel,
  });
  const leitura = criarLeituraMesaVoz({ banco, portas, mesa });
  return {
    config,
    /** Pergunta que o laço de som já responde ou recusa sozinho, sem precisar da pergunta do tipo. */
    respondePergunta: (pedido) => !["nenhuma", "nao_reconhecida"].includes(leitura.reconhecer(pedido).tipo),
    laco: Object.freeze({
      // O arquivo pode mudar durante a captura: o endereço interpretado tem de ser o conferido.
      interpretar(pedido, transporte) {
        if (config ? pedido.config?.mesa.endereco !== endereco : pedido.config !== undefined) return recusa("configuracao_alterada").falha;
        // A pergunta é tratada antes do intérprete: reconhecida, só lê; não reconhecida, não vira ajuste.
        const { tipo, motivo: razao, comando } = leitura.reconhecer(pedido);
        pedido.medicao?.definirTipo(tipo === "nenhuma" ? "som" : "leitura");
        if (tipo !== "nenhuma") pedido.medicao?.entrar("analise_local");
        if (tipo === "nenhuma") return laco.interpretar(pedido, transporte);
        if (tipo === "consulta") {
          const { operacao, canal, destino } = comando.pergunta;
          pedido.medicao?.propor([{ operacao, origem: "local", parametros: { canal, destino } }]);
          return { estado: "comando", comando: { leitura: comando } };
        }
        return tipo === "nao_reconhecida" ? duvida("pergunta_nao_reconhecida") : { estado: tipo, motivo: razao };
      },
      async executar(comando, sinal, pedidoId, confirmar) {
        if (comando.leitura) return leitura.executar(comando.leitura, sinal);
        escritaRecusada = emitiu = false;
        const resultado = await laco.executar(comando, sinal, pedidoId, confirmar);
        return escritaRecusada && (!emitiu || resultado.estado !== "resultado_desconhecido")
          ? { ...resultado, estado: "recusado", motivo: "conexao_alterada" } : resultado;
      },
    }),
    portas, historico, conferirConexao, endereco,
    encerrar: portas.encerrar,
  };
}
