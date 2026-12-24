// Almacenamiento local (IndexedDB). Todo se guarda en el teléfono.
let _db;
function abrir() {
  if (_db) return _db;
  _db = new Promise((res, rej) => {
    const r = indexedDB.open('pesca', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('personas', { keyPath: 'id' });
      d.createObjectStore('visitas', { keyPath: 'id' });
      d.createObjectStore('actividades', { keyPath: 'id' });
      d.createObjectStore('meta', { keyPath: 'k' });
    };
    r.onsuccess = () => {
      const d = r.result;
      // iOS puede cortar la conexión con la app en segundo plano: se vuelve a abrir en el próximo uso.
      d.onclose = () => { _db = null; };
      d.onversionchange = () => { d.close(); _db = null; };
      res(d);
    };
    r.onerror = () => rej(r.error);
  });
  _db.catch(() => { _db = null; });
  return _db;
}
// Una sola transacción de principio a fin: o queda todo guardado, o no queda nada a medias.
async function correr(stores, modo, fn, otraVez = true) {
  const d = await abrir();
  let t;
  try { t = d.transaction(stores, modo); }
  catch (e) { if (!otraVez) throw e; _db = null; return correr(stores, modo, fn, false); }
  return new Promise((res, rej) => {
    let rq;
    t.oncomplete = () => res(rq && rq.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('no se guardó'));
    try { rq = fn(t); } catch (e) { rej(e); try { t.abort(); } catch { /* ya terminó */ } }
  });
}
export const todos = s => correr(s, 'readonly', t => t.objectStore(s).getAll());
export const poner = (s, v) => correr(s, 'readwrite', t => t.objectStore(s).put(v));
export const borrar = (s, k) => correr(s, 'readwrite', t => t.objectStore(s).delete(k));
// Varias cosas a la vez: [['personas', registro], ['visitas', registro], …]. Un registro {borrar: id} lo elimina.
export const ponerVarios = pares => correr([...new Set(pares.map(p => p[0]))], 'readwrite', t => {
  for (const [s, v] of pares) if (v.borrar) t.objectStore(s).delete(v.borrar); else t.objectStore(s).put(v);
});
// Cambia un registro leyendo primero lo que hay guardado en ese momento (no lo que se veía en pantalla).
export async function cambiar(s, id, fn) {
  let nuevo = null;
  await correr(s, 'readwrite', t => {
    const o = t.objectStore(s), g = o.get(id);
    g.onsuccess = () => { nuevo = fn(g.result); if (nuevo) o.put(nuevo); };
  });
  return nuevo;
}
// Junta registros que llegan con los guardados. decidir(guardado, llega) devuelve lo que debe quedar, o null para no tocar.
export async function mezclar(s, llegan, decidir) {
  let n = 0;
  if (!llegan.length) return 0;
  await correr(s, 'readwrite', t => {
    const o = t.objectStore(s);
    for (const x of llegan) { const g = o.get(x.id); g.onsuccess = () => { const v = decidir(g.result, x); if (v) { o.put(v); n++; } }; }
  });
  return n;
}
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() :
  'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
export async function leerMeta() {
  const out = {};
  for (const m of await todos('meta')) out[m.k] = m.v;
  return out;
}
export const guardarMeta = (k, v) => poner('meta', { k, v });
