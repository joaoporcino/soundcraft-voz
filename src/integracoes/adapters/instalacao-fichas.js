const revisao = "467eab0884532adfb9d532c074efa1230962ce34";
const origem = "https://huggingface.co/alefiury/parakeet-tdt-v3-ptBR-30s-onnx/resolve/" + revisao;

export const fichasInstalacao = [
  {
    id: "fork-fixado", tipo: "mesa", nome: "Soundcraft Ui",
    operacao: "conexao_mesa_salvar", campos: ["mesa", "endereco"], segredos: [],
    requisitos: { bibliotecas: ["soundcraft-ui-fork"], arquivos: [] },
    teste: "mesa",
  },
  {
    id: "jev", tipo: "interpretacao", nome: "Jev",
    operacao: "instalacao_servico_voz_definir",
    campos: ["confianca-minima", "limiar-sim", "limiar-nao", "passo"],
    segredos: ["jev"], requisitos: { bibliotecas: [], arquivos: [] },
    teste: "provedor",
  },
  {
    id: "limites-da-voz", tipo: "limites", nome: "Limites da voz",
    operacao: "instalacao_servico_voz_definir",
    campos: ["nivel-master", "passo-master", "nivel-auxiliares", "passo-auxiliares", "excecoes-auxiliares",
      "atraso-maximo-s", "duracao-maxima-s", "silencio-maximo-s"],
    segredos: [], requisitos: { bibliotecas: [], arquivos: [] },
    teste: "limites",
  },
  {
    id: "parakeet-local", tipo: "transcricao", nome: "Parakeet local",
    operacao: "instalacao_servico_voz_definir", campos: ["python", "modelo"], segredos: [],
    requisitos: {
      pasta: "parakeet-tdt-v3-ptbr-int8",
      bibliotecas: ["requirements-parakeet.txt", "requirements-captura.txt"],
      arquivos: [
        {
          nome: "encoder-model.int8.onnx", tamanho: 654315598,
          sha256: "2c5ebaa2c0a67ef05cc20e794a0d61006d4733054d1f469b42c2a9aad0e40710",
        },
        {
          nome: "decoder_joint-model.int8.onnx", tamanho: 18309430,
          sha256: "c6ff05fd0e7babc0fce036421d3cc7f979cb2e64e3a7afcab95b29b39bc03c5d",
        },
        {
          nome: "nemo128.onnx", tamanho: 139764,
          sha256: "a9fde1486ebfcc08f328d75ad4610c67835fea58c73ba57e3209a6f6cf019e9f",
        },
        {
          nome: "vocab.txt", tamanho: 93939,
          sha256: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d",
        },
        {
          nome: "config.json", tamanho: 91,
          sha256: "6a2577a06b9de8dc201d08722d2fe8b27c5ba13cd5386ed3cf1edaa8807e7102",
        },
      ].map((arquivo) => ({ ...arquivo, url: origem + "/" + arquivo.nome })),
    },
    teste: "modelo",
  },
];
