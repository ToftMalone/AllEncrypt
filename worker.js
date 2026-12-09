/* AllEncrypt : worker de calcul (Argon2id, tranche de couches), hors du fil de l'interface.
   Les messages sont traités un par un, dans l'ordre d'arrivée : les lots d'un flux restent ordonnés. */
const V = self.location.search; // même version que la page (worker.js?v=…)
importScripts("vendor/libsodium-sumo.js" + V, "vendor/libsodium-wrappers-sumo.js" + V, "core.js" + V);

const sessions = new Map(); // sid → couches de cette tranche
let chain = self.sodium.ready;

async function handle(m) {
  const S = self.sodium;
  switch (m.t) {
    case "ping": return [{ core: CORE_REV }];
    case "argon": {
      const k = argon(m.input, m.salt, m.ops, m.memKib);
      m.input.fill(0);
      const key = k.slice(); S.memzero(k);
      return [{ key }, [key.buffer]];
    }
    case "init": {
      try {
        const r = await makeLayers(m.version, m.idx0, m.keys, m.fields);
        sessions.set(m.sid, r.layers);
        return [{ fields: m.fields ? null : r.fields }];
      } finally { for (const k of m.keys) k.fill(0); }
    }
    case "run": {
      const layers = sessions.get(m.sid);
      if (!layers) throw new Error("session");
      const pieces = await (m.dir === "enc" ? encBatch : decBatch)(layers, unpackPieces(m.buf, m.lens), m.first, m.total, m.ad);
      const o = packPieces(pieces);
      return [o, [o.buf]];
    }
    case "free": sessions.delete(m.sid); return null;
  }
  throw new Error("message");
}

self.onmessage = (e) => {
  const m = e.data;
  chain = chain.then(() => handle(m)).then((r) => {
    if (m.id && r) self.postMessage(Object.assign({ id: m.id }, r[0]), r[1] || []);
  }, (err) => {
    if (m.id) self.postMessage({ id: m.id, err: { code: err && err.aeCode, idx: err && err.idx, msg: String(err && err.message || err) } });
  });
};
