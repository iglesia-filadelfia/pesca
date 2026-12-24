// Base común. La llave es la pública (anon): solo permite llamar a subir_registros (enviar) y leer_registros (leer lo del equipo).
// Las tablas no se pueden leer ni escribir directamente. Si url/key quedan vacías, la app funciona solo con el teléfono.
export const NUBE = { url: 'https://tojhscgysikoscikyykz.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRvamhzY2d5c2lrb3NjaWt5eWt6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNTY2OTksImV4cCI6MjExMjgzMjY5OX0.3SvayHaIU5MRugUfF5oJat6CSebePQEyNssQraqbJbw' };
export const nubeActiva = () => !!(NUBE.url && NUBE.key);

// Con señal mala una petición puede quedar colgada para siempre: a los 25 segundos se corta y se reintenta después.
async function pedir(funcion, cuerpo) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
  try {
    const r = await fetch(NUBE.url + '/rest/v1/rpc/' + funcion, {
      method: 'POST', signal: c.signal, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', apikey: NUBE.key, Authorization: 'Bearer ' + NUBE.key },
      body: JSON.stringify(cuerpo),
    });
    if (!r.ok) { const e = new Error(funcion + ' ' + r.status); e.estado = r.status; throw e; }
    const texto = await r.text();
    return texto ? JSON.parse(texto) : null;
  } finally { clearTimeout(t); }
}

// Sube de a 100 y avisa con listo(tipo, registros) lo que la base aceptó. Si un registro es rechazado,
// los demás suben igual: se prueba de a uno y el malo queda pendiente en el teléfono.
export async function subirLote(x, dispositivo, listo) {
  const cola = [['actividades', x.actividades], ['personas', x.personas], ['visitas', x.visitas]];
  const enviar = (tipo, regs) => pedir('subir_registros', { p_personas: [], p_visitas: [], p_actividades: [], ['p_' + tipo]: regs, p_dispositivo: dispositivo || '' });
  let malos = 0;
  for (const [tipo, regs] of cola) {
    for (let i = 0; i < regs.length; i += 100) {
      const parte = regs.slice(i, i + 100);
      try { await enviar(tipo, parte); await listo(tipo, parte); }
      catch (e) {
        if (!(e.estado >= 400 && e.estado < 500) || [401, 403, 408, 429].includes(e.estado)) throw e;
        for (const r of parte) {
          try { await enviar(tipo, [r]); await listo(tipo, [r]); }
          catch (e2) { if (!(e2.estado >= 400 && e2.estado < 500)) throw e2; malos++; }
        }
      }
    }
  }
  return malos;
}

// Descarga todo lo del equipo. Siempre completo: la base filtra «desde» con la hora escrita por cada teléfono,
// y así se saltaba lo que alguien anotó sin señal y subió más tarde.
export const bajarTodo = () => pedir('leer_registros', { p_desde: 0 });
