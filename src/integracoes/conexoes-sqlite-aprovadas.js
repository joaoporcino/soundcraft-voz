const aprovadas = new WeakSet();

export function conexaoAprovada(db) { return aprovadas.has(db); }
export function aprovarConexao(db) { aprovadas.add(db); }
export function revogarConexao(db) { aprovadas.delete(db); }
