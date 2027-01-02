import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, statSync, truncateSync } from "node:fs";
import { dirname, join } from "node:path";

const CAUSAS = [
  ["sem_espaco", /\bENOSPC\b|No space left on device|WinError 112\b/],
  ["em_uso", /\b(?:EBUSY|ETXTBSY)\b|\bEPERM\b[\s\S]*\bunlink\b|WinError 32\b/],
  ["sem_rede", /\b(?:ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|UND_ERR_\w+)\b|getaddrinfo|NewConnectionError|Max retries exceeded|fetch failed/],
  ["sem_permissao", /\b(?:EPERM|EACCES)\b|WinError 5\b/],
];
const LIMITE_DO_REGISTRO = 256 * 1024;

const textoDaFalha = (falha) => [falha?.code, falha?.message, falha?.stderr, falha?.cause?.code, falha?.cause?.message]
  .filter((parte) => typeof parte === "string").join("\n");

export const falhaPor = (causa, mensagem = causa) => Object.assign(new Error(mensagem), { causa });

/** Acrescenta a causa reconhecida no código do sistema ou na saída do npm e do pip. */
export function comCausa(falha) {
  if (falha && typeof falha === "object" && !falha.causa) {
    falha.causa = CAUSAS.find(([, padrao]) => padrao.test(textoDaFalha(falha)))?.[0];
  }
  return falha;
}

/** O Windows não substitui biblioteca carregada: abrir para escrita recusa com EBUSY, sem alterar o arquivo. */
export function temArquivoEmUso(pasta) {
  if (!existsSync(pasta)) return false;
  return readdirSync(pasta, { recursive: true }).some((nome) => {
    if (!/\.(?:node|pyd|dll|exe)$/i.test(nome)) return false;
    try {
      closeSync(openSync(join(pasta, nome), "r+"));
      return false;
    } catch (erro) {
      return ["EBUSY", "ETXTBSY"].includes(erro.code);
    }
  });
}

/** Diário local das falhas da instalação. Fica fora do projeto, e endereço com credencial perde a credencial. */
export function criarRegistroFalhas({ localAppData, agora = () => new Date() }) {
  const arquivo = localAppData && join(localAppData, "soundcraft", "instalacao.log");
  return function registrar(etapa, falha) {
    if (!arquivo) return undefined;
    try {
      mkdirSync(dirname(arquivo), { recursive: true });
      if (existsSync(arquivo) && statSync(arquivo).size > LIMITE_DO_REGISTRO) truncateSync(arquivo);
      const texto = textoDaFalha(falha).replace(/\/\/[^/\s]*@/g, "//").slice(-4000);
      appendFileSync(arquivo, `${agora().toISOString()} ${etapa} ${falha?.causa ?? "sem_causa"}\n${texto}\n\n`);
      return arquivo;
    } catch {
      return undefined;
    }
  };
}
