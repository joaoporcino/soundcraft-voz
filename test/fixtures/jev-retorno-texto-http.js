import assert from "node:assert/strict";

// Injeção no limite HTTP da CLI para os ensaios que precisam de um processo separado.
globalThis.fetch = async (url, { body, method, headers }) => {
  assert.equal(url, "https://api.typesafe.ai/v1/systemone");
  assert.equal(method, "POST");
  assert.equal(headers.Authorization, "Bearer credencial-ficticia");
  const { questions } = JSON.parse(body);
  const choice = (escolha) => ({ type: "choice", choice: escolha });
  return Response.json({ answers: questions.operacao
    ? { operacao: choice("nivel_envio") }
    : { fonte: choice("fonte_1"), nivel: choice(Object.keys(questions.nivel.criteria)[0]) } });
};
