import * as DB from './db.js';
import { nubeActiva, subirLote, bajarTodo } from './nube.js';
const VERSION = '1.9';

/* ---------- utilidades ---------- */
const $app = document.getElementById('app');
const $top = document.getElementById('top');
const $tabs = document.getElementById('tabs');
const $toast = document.getElementById('toast');

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(3)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
  return e;
};

const ICONOS = {
  inicio: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  personas: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.7.2 4.5 2.1 4.5 5.8"/>',
  mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  mas2: '<path d="M12 5v14M5 12h14"/>',
  refrescar: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  tic: '<path d="M4 12.5l5 5L20 6.5"/>',
  tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  chat: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  bajar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  subir: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  letra: '<path d="M3 19l5-14 5 14M5 14h6M15 19l3-8 3 8M16 17h4"/>',
  ayuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  rayo: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  lapiz: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  basura: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  bandera: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  gps: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  atras: '<path d="M15 5l-7 7 7 7"/>',
  tabla: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
};
const ico = n => {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[n]}</svg>`;
  return t.content.firstChild;
};

const ESTADOS = {
  nuevo: ['Nuevo', 'e-nuevo'], por_visitar: ['Por visitar', 'e-visitar'], visitado: ['Visitado', 'e-visitado'],
  seguimiento: ['En seguimiento', 'e-seg'], integrado: ['Se integró a la iglesia', 'e-int'], no_contactable: ['No contactable', 'e-no'],
};
const NECES = [
  ['visita', 'Quiere ser visitado'], ['oracion', 'Pide oración'], ['estudio', 'Quiere conocer más de Dios'],
  ['iglesia', 'Quiere venir a la iglesia'], ['ayuda', 'Necesita ayuda'], ['datos', 'Solo dejó sus datos'],
];
const nombreNecesidad = k => (NECES.find(n => n[0] === k) || [k, k])[1];
const estadoChip = e => h('span', { class: 'estado ' + (ESTADOS[e] || ESTADOS.nuevo)[1] }, (ESTADOS[e] || ESTADOS.nuevo)[0]);

let toastT;
function aviso(msg) {
  $toast.textContent = msg; $toast.classList.add('ver');
  clearTimeout(toastT); toastT = setTimeout(() => $toast.classList.remove('ver'), 2600);
}
const fmt = ts => new Date(ts).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const esHoy = ts => new Date(ts).toDateString() === new Date().toDateString();
const digitos = s => String(s || '').replace(/\D/g, '');
const llano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nombreCompleto = p => [p.nombre, p.apellido].filter(Boolean).join(' ');

/* ---------- estado en memoria ---------- */
let M = {};            // ajustes
let personas = [], visitas = [], actividades = [];
const vivas = () => personas.filter(p => !p.eliminado);

// Un registro incompleto (de un archivo viejo o de la base) no debe botar la lista entera.
const completa = p => p.eliminado ? { ...p, necesidades: [] } : { ...p, nombre: String(p.nombre || 'Sin nombre'), necesidades: Array.isArray(p.necesidades) ? p.necesidades : [], estado: ESTADOS[p.estado] ? p.estado : 'nuevo', creado: p.creado || p.actualizado || 0 };
async function cargar(subir = true) {
  const [P, V, A] = await Promise.all([DB.todos('personas'), DB.todos('visitas'), DB.todos('actividades')]);
  personas = P.map(completa); visitas = V; actividades = A.sort((a, b) => (a.creado || 0) - (b.creado || 0));
  if (subir) programarSubida();
}
async function ajuste(k, v) { M[k] = v; await DB.guardarMeta(k, v); }
// Siempre posterior a la versión anterior, aunque el reloj de este teléfono esté atrasado.
const despuesDe = x => Math.max(Date.now(), ((x && x.actualizado) || 0) + 1);
// Guarda solo los campos que cambiaron, sobre lo último que haya guardado: no pisa lo que llegó del equipo mientras tanto.
async function guardarCambios(id, cambios) {
  const p = await DB.cambiar('personas', id, g => g && !g.eliminado ? { ...g, ...(typeof cambios === 'function' ? cambios(completa(g)) : cambios), actualizado: despuesDe(g) } : null);
  await cargar();
  if (!p) aviso('Alguien del equipo ya borró a esta persona');
  return p;
}
const actividadActual = () => actividades.find(a => a.id === M.actividad) || actividades[0] || { id: 'act-pintana', nombre: 'La Pintana' };

function aplicarLetra() {
  document.documentElement.classList.remove('l2', 'l3');
  if (M.letra === 2) document.documentElement.classList.add('l2');
  if (M.letra === 3) document.documentElement.classList.add('l3');
}

/* ---------- ventanas ---------- */
const hojas = [];
function hoja(...contenido) {
  const fondo = h('div', { class: 'fondo-hoja', onclick: e => { if (e.target === fondo) cerrar(); } },
    h('div', { class: 'hoja', role: 'dialog', 'aria-modal': 'true' }, contenido));
  const cerrar = () => { fondo.remove(); const i = hojas.indexOf(cerrar); if (i >= 0) hojas.splice(i, 1); if (cerrar.alCerrar) cerrar.alCerrar(); };
  hojas.push(cerrar);
  document.body.append(fondo);
  return cerrar;
}
// Pregunta con varios botones. Cerrar tocando afuera, o con «atrás», vale por la última opción.
function preguntar(titulo, texto, botones) {
  return new Promise(res => {
    const cerrar = hoja(h('h2', {}, titulo), texto && h('p', {}, texto),
      h('div', { class: 'pila' }, botones.map(([t, valor, clase]) => h('button', { class: 'btn ' + (clase || ''), onclick: () => { res(valor); cerrar(); } }, t))));
    cerrar.alCerrar = () => res(botones[botones.length - 1][1]);
  });
}
const confirmar = (titulo, texto, si, peligro = false) => preguntar(titulo, texto, [[si, true, peligro ? 'peligro' : 'prim'], ['Cancelar', false]]);
// Un solo guardado por toque, y si algo falla se avisa sin perder lo escrito.
async function intentar(boton, fn) {
  if (boton.disabled) return;
  boton.disabled = true;
  try { await fn(); }
  catch (e) {
    console.error(e);
    hoja(h('h2', {}, 'No se pudo guardar'), h('p', {}, 'Lo que escribiste sigue en la pantalla. Intenta de nuevo. Si se repite, revisa que el teléfono tenga espacio libre y anótalo en papel por si acaso.'),
      h('button', { class: 'btn prim', onclick: () => hojas[hojas.length - 1]() }, 'Entendido'));
  }
  boton.disabled = false;
}
/* ---------- borradores: lo que se está escribiendo no se pierde si el teléfono cierra la app ---------- */
const borrador = {
  leer(k) { try { return JSON.parse(localStorage.getItem('pesca.borrador.' + k)); } catch { return null; } },
  guardar(k, v) { try { localStorage.setItem('pesca.borrador.' + k, JSON.stringify(v)); } catch { /* sin espacio: queda en pantalla */ } },
  borrar(k) { try { localStorage.removeItem('pesca.borrador.' + k); } catch { /* nada */ } },
};

/* ---------- navegación ---------- */
let cur = null, sentinel = false, hayNueva = false;
function go(nombre, arg, quieto) {
  // Si hay versión nueva, se recarga solo al pasar por una pantalla segura (nunca en medio de un registro).
  if (hayNueva && ['inicio', 'personas', 'mas'].includes(nombre) && !hojas.length) { location.reload(); return; }
  const alto = window.scrollY; if (!quieto) $toast.classList.remove('ver');
  cur = { nombre, arg };
  const v = VISTAS[nombre](arg);
  cur.back = v.back || null; cur.refrescar = v.refrescar || null;
  $app.replaceChildren(v.body);
  $app.className = v.tabs ? '' : 'sin-tabs';
  // encabezado
  $top.replaceChildren(h('div', { class: 'barra' },
    v.back ? h('button', { class: 'atras', onclick: () => v.back(), 'aria-label': 'Volver' }, ico('atras'), 'Atrás')
           : h('img', { src: 'icons/icon-v4-192.png', alt: '' }),
    h('h1', {}, v.titulo || 'Pesca')));
  const fl = $top.querySelector('.atras svg'); if (fl) fl.style.cssText = 'width:1.4rem;height:1.4rem';
  // pestañas
  $tabs.classList.toggle('oculto', !v.tabs);
  if (v.tabs) {
    $tabs.replaceChildren(...[['inicio', 'Inicio'], ['personas', 'Personas'], ['mas', 'Más']].map(([k, t]) =>
      h('button', { 'aria-current': v.tab === k ? 'page' : null, onclick: () => go(k) }, ico(k), t)));
  }
  window.scrollTo(0, quieto ? alto : 0);
  if (v.back && !sentinel) { history.pushState({ pesca: 1 }, ''); sentinel = true; }
}
window.addEventListener('popstate', () => {
  sentinel = false;
  if (hojas.length) hojas[hojas.length - 1]();
  else if (cur && cur.back) cur.back();
  // Sigue habiendo a dónde volver: el próximo «atrás» del teléfono tampoco debe cerrar la app.
  if (cur && cur.back && !sentinel) { history.pushState({ pesca: 1 }, ''); sentinel = true; }
});
// Muestra lo que llegó del equipo sin mover la pantalla ni interrumpir.
function repintar() {
  if (!cur || hojas.length) return;
  if (cur.refrescar) cur.refrescar();
  else if (['inicio', 'ficha'].includes(cur.nombre)) go(cur.nombre, cur.arg, true);
}

/* ---------- formularios ---------- */
const campo = (etiqueta, input, ayuda) => h('label', { class: 'campo' }, h('span', {}, etiqueta), input, ayuda && h('small', {}, ayuda));
const opcion = (texto, activo, alt) => {
  const b = h('button', { type: 'button', class: 'opcion', 'aria-pressed': String(!!activo) },
    h('span', { class: 'caja' }, ico('tic')), h('span', {}, texto));
  b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); alt(on); });
  return b;
};
function dictado(area) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return h('p', { class: 'suave' }, 'Consejo: toca el micrófono de tu teclado para hablar en vez de escribir.');
  let rec = null;
  const b = h('button', { type: 'button', class: 'btn', onclick: () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'es-CL'; rec.interimResults = false;
    rec.onresult = e => { area.value = (area.value + ' ' + e.results[0][0].transcript).trim(); area.dispatchEvent(new Event('input', { bubbles: true })); };
    rec.onend = () => { rec = null; b.lastChild.textContent = 'Hablar para escribir'; };
    rec.onerror = () => aviso('No se pudo escuchar. Usa el micrófono del teclado.');
    rec.start(); b.lastChild.textContent = 'Escuchando… toca para parar';
  } }, ico('mic'), h('span', {}, 'Hablar para escribir'));
  return b;
}
const necesidadesUI = (d, cambio) => h('div', {}, NECES.map(([k, t]) => opcion(t, d.necesidades.includes(k), on => {
  d.necesidades = on ? [...d.necesidades, k] : d.necesidades.filter(x => x !== k);
  if (cambio) cambio();
})));
const nuevoBorrador = () => ({ nombre: '', apellido: '', telefono: '', sinTel: false, direccion: '', referencia: '', lat: null, lng: null, necesidades: [], nota: '' });

async function crearPersona(d) {
  const ahora = Date.now();
  const p = {
    id: DB.uid(), actividadId: actividadActual().id, nombre: d.nombre.trim(), apellido: d.apellido.trim(),
    telefono: d.sinTel ? '' : d.telefono.trim(), direccion: d.direccion.trim(), referencia: d.referencia.trim(),
    lat: d.lat, lng: d.lng, necesidades: d.necesidades, nota: d.nota.trim(),
    consentimiento: true, consentimientoFecha: ahora,
    estado: d.necesidades.every(n => n === 'datos') ? 'nuevo' : 'por_visitar',
    registradoPor: M.nombre, creado: ahora, actualizado: ahora,
  };
  await DB.poner('personas', p); borrador.borrar('registro'); await cargar();
  return p;
}
async function guardarConDuplicados(d) {
  const t = digitos(d.telefono);
  const dup = !d.sinTel && t.length >= 8 && vivas().find(p => digitos(p.telefono) === t);
  if (dup) {
    const que = await preguntar('Ya existe este teléfono', `${nombreCompleto(dup)} ya está anotada con este número. ¿Es la misma persona?`,
      [['Sí, ver su ficha', 'ficha', 'prim'], ['No, es otra persona', 'otra'], ['Volver', 'volver']]);
    if (que === 'ficha') { borrador.borrar('registro'); go('ficha', dup.id); }
    if (que === 'otra') { const p = await crearPersona(d); go('exito', p.id); }
    return;
  }
  const p = await crearPersona(d);
  go('exito', p.id);
}

/* ---------- vistas ---------- */
const VISTAS = {};

VISTAS.bienvenida = () => {
  const inp = h('input', { type: 'text', autocomplete: 'given-name', placeholder: 'Tu nombre', enterkeyhint: 'go' });
  const entrar = async () => {
    const n = inp.value.trim(); if (!n) { aviso('Escribe tu nombre para seguir'); inp.focus(); return; }
    await ajuste('nombre', n); go('inicio');
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') entrar(); });
  return { titulo: 'Pesca', tabs: false, body: h('div', { class: 'bienvenida' },
    h('img', { src: 'icons/icon-v4-512.png', alt: 'Logo de Pesca' }),
    h('h2', {}, 'Bienvenido a Pesca'),
    h('p', {}, 'Aquí anotamos a las personas que quieren ser visitadas o acercarse a la iglesia.'),
    h('p', { class: 'suave' }, 'Todo se guarda en este teléfono, aunque no tengas internet.'),
    h('div', { style: 'text-align:left;margin-top:1.4rem' }, campo('¿Cómo te llamas?', inp, 'Así sabremos quién registró a cada persona.')),
    h('button', { class: 'btn prim', onclick: entrar }, 'Entrar')) };
};

VISTAS.inicio = () => {
  const act = actividadActual(), vv = vivas().filter(p => p.actividadId === act.id);
  const porVisitar = vv.filter(p => p.estado === 'por_visitar').length;
  const hoy = vv.filter(p => esHoy(p.creado)).length;
  const b = borrador.leer('registro'), pend = nPend();
  const ios = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && !M.ocultarInstalar;
  return { titulo: 'Pesca', tabs: true, tab: 'inicio', body: h('div', { class: 'pila' },
    h('div', { class: 'card fila', style: 'align-items:center' },
      h('div', { style: 'flex:1' }, h('div', { class: 'suave' }, 'Actividad actual'), h('div', { class: 't' }, act.nombre)),
      actividades.length > 1 && h('button', { class: 'btn', style: 'width:auto;min-height:2.8rem', onclick: () => elegirActividad() }, 'Cambiar'),
      botonSync()),
    h('button', { class: 'btn prim gigante', onclick: () => go('registrar') }, ico('mas2'), b ? 'Seguir anotando' + (b.d.nombre ? ' a ' + b.d.nombre : '') : 'Registrar persona'),
    pend > 0 && fallo && h('div', { class: 'card aviso' }, h('div', { class: 't' }, pend === 1 ? 'Falta subir 1 anotación' : `Faltan subir ${pend} anotaciones`),
      h('div', { class: 'suave' }, 'Están guardadas en este teléfono y se subirán solas cuando haya buena señal. No borres la app.')),
    h('button', { class: 'btn', onclick: () => { F.filtro = 'por_visitar'; F.todas = false; go('personas'); } }, ico('lista'), `Por visitar (${porVisitar})`),
    h('div', { class: 'card suave' }, `Hoy: ${hoy} · En total: ${vv.length} persona${vv.length === 1 ? '' : 's'}`),
    vivas().length === 0 && h('div', { class: 'card' }, h('div', { class: 't' }, '¿Primera vez? Es muy fácil'),
      h('ol', { class: 'pasos' }, h('li', {}, 'Toca el botón azul grande «Registrar persona».'), h('li', {}, 'Responde una pregunta por pantalla.'), h('li', {}, 'Listo: se guarda solo, aunque no haya internet.'))),
    ios && h('div', { class: 'card' }, h('div', { class: 't' }, 'Instálala para no perder datos'), h('p', { class: 'suave' }, 'Si solo la usas en Safari, el iPhone puede borrar lo que no se ha subido. En Safari toca el botón Compartir (cuadrito con flecha) y luego «Añadir a pantalla de inicio».'),
      h('button', { class: 'btn', onclick: async () => { await ajuste('ocultarInstalar', true); go('inicio'); } }, 'Entendido'))) };
};

/* --- registrar: asistente de 5 pasos --- */
VISTAS.registrar = () => {
  const previo = borrador.leer('registro');
  const d = { ...nuevoBorrador(), ...(previo && previo.d) }, cont = h('div'); const TOTAL = 5;
  let paso = previo ? Math.min(Math.max(previo.paso | 0, 0), TOTAL - 1) : 0;
  const anotar = () => { if (d.nombre || d.apellido || d.telefono || d.direccion || d.nota || d.necesidades.length) borrador.guardar('registro', { d, paso }); };
  const escribe = (el, k) => { el.addEventListener('input', () => { d[k] = el.value; anotar(); }); return el; };
  const salir = async () => {
    if (!borrador.leer('registro')) { go('inicio'); return; }
    const que = await preguntar('¿Dejar de anotar?', 'Puedes seguir después: lo que escribiste queda guardado en este teléfono.', [['Seguir después', 'despues', 'prim'], ['Borrar lo escrito', 'borrar', 'peligro'], ['Volver a anotar', 'no']]);
    if (que === 'borrar') borrador.borrar('registro');
    if (que !== 'no') go('inicio');
  };
  const volver = () => { if (paso === 0) salir(); else { paso--; pintar(); } };
  const nom = () => d.nombre.trim().split(/\s+/)[0] || 'la persona';
  const marco = (titulo, ayuda, contenido, sig, textoSig = 'Siguiente') => {
    cont.replaceChildren(
      h('div', { class: 'progreso', 'aria-label': `Paso ${paso + 1} de ${TOTAL}` }, [...Array(TOTAL)].map((_, i) => h('i', { class: i <= paso ? 'on' : '' }))),
      h('div', { class: 'suave' }, `Paso ${paso + 1} de ${TOTAL}`),
      h('h2', {}, titulo), ayuda ? h('p', { class: 'suave' }, ayuda) : '', contenido,
      h('div', { class: 'pie pila' }, h('button', { class: 'btn prim', onclick: sig }, textoSig),
        paso > 0 && h('button', { class: 'btn', onclick: volver }, 'Atrás')));
    const ult = [...cont.querySelectorAll('input[type=text],input[type=tel]')].pop();
    if (ult) { ult.setAttribute('enterkeyhint', 'next'); ult.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sig(e); } }); }
  };
  const pintar = () => {
    window.scrollTo(0, 0); anotar();
    if (paso === 0) {
      const n = h('input', { type: 'text', value: d.nombre, autocomplete: 'off', autocapitalize: 'words', placeholder: 'Nombre' });
      const a = h('input', { type: 'text', value: d.apellido, autocomplete: 'off', autocapitalize: 'words', placeholder: 'Apellido (si lo sabe)' });
      escribe(n, 'nombre'); escribe(a, 'apellido');
      marco('¿Cómo se llama?', null, h('div', {}, campo('Nombre', n), campo('Apellido', a)), () => {
        d.nombre = n.value; d.apellido = a.value;
        if (!d.nombre.trim()) { aviso('Falta el nombre'); n.focus(); return; } paso++; pintar();
      });
      setTimeout(() => n.focus(), 50);
    } else if (paso === 1) {
      const t = h('input', { type: 'tel', inputmode: 'tel', value: d.telefono, placeholder: 'Ej: 9 1234 5678', disabled: d.sinTel });
      escribe(t, 'telefono');
      marco(`¿Cómo contactamos a ${nom()}?`, null, h('div', {},
        campo('Teléfono', t), opcion('No tiene teléfono', d.sinTel, on => { d.sinTel = on; t.disabled = on; if (on) t.value = d.telefono = ''; anotar(); })),
      () => {
        d.telefono = t.value;
        if (!d.sinTel && digitos(d.telefono).length < 8) { aviso('Escribe el teléfono, o marca «No tiene teléfono»'); t.focus(); return; }
        paso++; pintar();
      });
    } else if (paso === 2) {
      const dir = h('textarea', { placeholder: 'Ej: Pasaje Los Aromos 123, casa verde' }); dir.value = d.direccion; escribe(dir, 'direccion');
      marco(`¿Dónde vive ${nom()}?`, 'Anótala como te la diga la persona. Si no la sabe, puedes seguir.', h('div', {}, campo('Dirección', dir)),
        () => { d.direccion = dir.value; paso++; pintar(); },
        'Siguiente');
    } else if (paso === 3) {
      marco(`¿Qué necesita ${nom()}?`, 'Marca todo lo que corresponda.', necesidadesUI(d, anotar), () => {
        if (!d.necesidades.length) { aviso('Marca al menos una opción'); return; } paso++; pintar();
      });
    } else {
      const nota = h('textarea', { placeholder: 'Ej: pidió oración por su hija; prefiere visita en la tarde' }); nota.value = d.nota; escribe(nota, 'nota');
      marco('Último paso', null, h('div', {},
        campo('Nota (opcional)', nota), dictado(nota)),
      ev => { d.nota = nota.value; intentar(ev.currentTarget, () => guardarConDuplicados(d)); }, 'Guardar');
    }
  };
  pintar();
  return { titulo: 'Registrar persona', tabs: false, back: volver, body: cont };
};

// Queda una marca de «borrada», no un hueco: si ya se había subido, un hueco la haría volver desde la base.
const lapida = g => g ? { id: g.id, eliminado: true, actividadId: g.actividadId, necesidades: [], actualizado: despuesDe(g) } : null;
VISTAS.exito = id => {
  const p = personas.find(x => x.id === id);
  const deshacer = h('button', { class: 'btn peligro' }, 'Deshacer (10)');
  let s = 10; const iv = setInterval(() => {
    s--; if (s <= 0 || !deshacer.isConnected) { clearInterval(iv); deshacer.remove(); } else deshacer.textContent = `Deshacer (${s})`;
  }, 1000);
  deshacer.addEventListener('click', async () => {
    clearInterval(iv); await DB.cambiar('personas', id, lapida); await cargar(); go('inicio'); aviso('Registro deshecho');
  });
  return { titulo: 'Guardado', tabs: false, body: h('div', { class: 'pila' },
    h('div', { class: 'exito' }, h('div', { class: 'tic' }, ico('tic')), h('h2', {}, 'Guardado ✓'),
      h('p', {}, p ? `Se registró a ${nombreCompleto(p)} en ${actividadActual().nombre}.` : '')),
    h('button', { class: 'btn prim', onclick: () => go('registrar') }, ico('mas2'), 'Registrar otra persona'),
    h('button', { class: 'btn', onclick: () => go('inicio') }, 'Volver al inicio'), deshacer) };
};

/* --- personas --- */
const F = { filtro: 'todos', q: '', todas: false };
VISTAS.personas = () => {
  const lista = h('div'), info = h('p', { class: 'suave' });
  const FILTROS = [['todos', 'Todas'], ['por_visitar', 'Por visitar'], ['visitado', 'Visitadas'], ['seguimiento', 'En seguimiento'], ['hoy', 'Registradas hoy'], ['mios', 'Las que yo anoté']];
  const chips = h('div', { class: 'chips envuelve' }, FILTROS.map(([k, t]) => h('button', { class: 'chip', 'data-k': k, 'aria-pressed': String(F.filtro === k),
    onclick: () => { F.filtro = k; pintar(); } }, t)));
  const pintar = () => {
    const act = actividadActual(), q = llano(F.q.trim()), qd = digitos(F.q);
    let L = vivas().filter(p => F.todas || p.actividadId === act.id);
    if (F.filtro === 'por_visitar' || F.filtro === 'visitado' || F.filtro === 'seguimiento') L = L.filter(p => p.estado === F.filtro);
    if (F.filtro === 'hoy') L = L.filter(p => esHoy(p.creado));
    if (F.filtro === 'mios') L = L.filter(p => p.registradoPor === M.nombre);
    if (q) L = L.filter(p => llano([nombreCompleto(p), p.telefono, p.direccion, p.referencia, p.nota].join(' ')).includes(q) || (qd.length > 3 && digitos(p.telefono).includes(qd)));
    L.sort((a, b) => b.creado - a.creado);
    lista.replaceChildren(...(L.length ? L.map(tarjeta) : [h('div', { class: 'vacio' }, ico('personas'),
      h('p', {}, q ? 'No encontramos a nadie con eso.' : F.filtro === 'todos' ? 'Aún no hay personas registradas.' : 'No hay nadie en esta lista.'),
      !q && F.filtro === 'todos' && h('button', { class: 'btn prim', onclick: () => go('registrar') }, ico('mas2'), 'Registrar persona'))]));
    chips.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === F.filtro)));
    info.replaceChildren(...[`${L.length} persona${L.length === 1 ? '' : 's'}` + (actividades.length > 1 ? ` · ${F.todas ? 'todas las actividades' : act.nombre} ` : ''),
      actividades.length > 1 && h('a', { href: '#', style: 'color:var(--pet);font-weight:700', onclick: e => { e.preventDefault(); F.todas = !F.todas; pintar(); } }, F.todas ? '(solo esta)' : '(ver todas)')].filter(Boolean));
  };
  const tarjeta = p => h('button', { class: 'persona', onclick: () => go('ficha', p.id) },
    h('div', { class: 'n' }, nombreCompleto(p)),
    h('div', { class: 's' }, p.direccion || p.referencia || (p.lat != null ? 'Ubicación guardada' : 'Sin dirección')),
    h('div', { class: 'pie2' }, estadoChip(p.estado), h('span', { class: 'tag' }, p.necesidades.filter(n => n !== 'datos').slice(0, 2).map(nombreNecesidad).join(' · '))));
  const buscar = h('input', { type: 'search', placeholder: 'Buscar por nombre o teléfono', value: F.q, 'aria-label': 'Buscar' });
  buscar.addEventListener('input', () => { F.q = buscar.value; pintar(); });
  pintar();
  return { titulo: 'Personas', tabs: true, tab: 'personas', refrescar: pintar, body: h('div', {}, buscar, h('div', { style: 'height:.6rem' }), chips, info, lista) };
};

/* --- ficha --- */
const waNum = t => { const d = digitos(t); if (d.length === 9 && d[0] === '9') return '56' + d; if (d.length === 8) return '569' + d; return d; };
VISTAS.ficha = id => {
  const p = personas.find(x => x.id === id && !x.eliminado);
  if (!p) return VISTAS.personas();
  const vs = visitas.filter(v => v.personaId === id).sort((a, b) => b.fecha - a.fecha);
  const mapa = p.lat != null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : p.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.direccion + ', Chile')}` : null;
  const dato = (t, v) => v ? h('div', {}, h('dt', {}, t), h('dd', {}, v)) : null;
  return { titulo: nombreCompleto(p), tabs: false, back: () => go('personas'), body: h('div', { class: 'pila' },
    h('div', { class: 'card fila', style: 'align-items:center' }, h('div', {}, estadoChip(p.estado)),
      h('button', { class: 'btn', style: 'width:auto;min-height:2.8rem', onclick: () => cambiarEstado(p) }, 'Cambiar estado')),
    p.telefono && h('div', { class: 'fila' },
      h('a', { class: 'btn pet', href: 'tel:' + (waNum(p.telefono).length >= 11 ? '+' : '') + waNum(p.telefono) }, ico('tel'), 'Llamar'),
      h('a', { class: 'btn', href: 'https://wa.me/' + waNum(p.telefono), target: '_blank', rel: 'noopener' }, ico('chat'), 'WhatsApp')),
    mapa && h('a', { class: 'btn', href: mapa, target: '_blank', rel: 'noopener' }, ico('pin'), 'Cómo llegar'),
    h('button', { class: 'btn prim', onclick: () => go('visita', id) }, ico('mas2'), 'Anotar una visita'),
    h('dl', { class: 'datos' },
      dato('Teléfono', p.telefono || 'No tiene'), dato('Dirección', p.direccion), dato('Referencia', p.referencia),
      p.lat != null && dato('Ubicación', `${p.lat}, ${p.lng}`),
      dato('Necesita', p.necesidades.map(nombreNecesidad).join('\n')), dato('Nota', p.nota),
      dato('Actividad', (actividades.find(a => a.id === p.actividadId) || {}).nombre),
      dato('Registrada', `${fmt(p.creado)} · por ${p.registradoPor || '—'}`)),
    h('h3', {}, `Visitas (${vs.length})`),
    vs.length ? vs.map(v => h('div', { class: 'visita' }, h('b', {}, `${fmt(v.fecha)} · ${v.resultado}`), v.nota && h('div', {}, v.nota), h('div', { class: 'suave' }, 'Anotó ' + (v.por || '—'))))
              : h('p', { class: 'suave' }, 'Todavía no hay visitas anotadas.'),
    h('div', { style: 'height:.5rem' }),
    h('button', { class: 'btn', onclick: () => go('editar', id) }, ico('lapiz'), 'Corregir datos'),
    h('button', { class: 'btn peligro', onclick: () => borrarPersona(p) }, ico('basura'), 'Borrar a esta persona')) };
};
function cambiarEstado(p) {
  const cerrar = hoja(h('h2', {}, 'Estado de ' + p.nombre), h('div', {}, Object.entries(ESTADOS).map(([k, [t]]) =>
    h('button', { class: 'opcion', 'aria-pressed': String(p.estado === k), onclick: ev => intentar(ev.currentTarget, async () => { const ok = await guardarCambios(p.id, { estado: k }); cerrar(); go('ficha', p.id); if (ok) aviso('Estado cambiado'); }) },
      h('span', { class: 'caja' }, ico('tic')), h('span', {}, t)))));
}
async function borrarPersona(p) {
  if (!await confirmar('¿Borrar a ' + nombreCompleto(p) + '?', 'Se borra para todo el equipo, no solo en este teléfono, junto con sus visitas.', 'Sí, borrar para todos', true)) return;
  await cargar(false); p = personas.find(x => x.id === p.id && !x.eliminado);   // pudo cambiar mientras se preguntaba
  if (!p) { aviso('Alguien del equipo ya la había borrado'); go('personas'); return; }
  const suyas = visitas.filter(v => v.personaId === p.id), antes = { ...p };
  try { await DB.ponerVarios([['personas', lapida(p)], ...suyas.map(v => ['visitas', { borrar: v.id }])]); }
  catch { aviso('No se pudo borrar. Intenta de nuevo.'); return; }
  await cargar(); go('borrada', { antes, suyas });
}
VISTAS.borrada = ({ antes, suyas }) => ({ titulo: 'Borrada', tabs: false, back: () => go('personas'), body: h('div', { class: 'pila' },
  h('h2', {}, `Borraste a ${nombreCompleto(antes)}`), h('p', {}, 'Si fue sin querer, puedes recuperarla ahora. Al salir de esta pantalla ya no se podrá.'),
  h('button', { class: 'btn prim', onclick: ev => intentar(ev.currentTarget, async () => {
    const ya = personas.find(x => x.id === antes.id);
    M.recup = { ...M.recup, [antes.id]: 1 };
    await DB.ponerVarios([['personas', { ...antes, actualizado: despuesDe(ya) }], ...suyas.map(v => ['visitas', v]), ['meta', { k: 'recup', v: M.recup }]]);
    await cargar(); go('ficha', antes.id); aviso('Recuperada ✓');
  }) }, 'Recuperarla'),
  h('button', { class: 'btn', onclick: () => go('personas') }, 'Listo')) });

VISTAS.editar = id => {
  const p = personas.find(x => x.id === id && !x.eliminado); if (!p) return VISTAS.personas();
  // El borrador recuerda lo tocado y cómo estaba antes: al guardar no se revierte lo que cambió otra persona mientras tanto.
  const CAMPOS = ['nombre', 'apellido', 'telefono', 'direccion', 'nota', 'necesidades'], k0 = 'editar.' + id, previo = borrador.leer(k0) || {};
  const antes = { ...p, ...previo.antes }, d = { ...p, necesidades: [...p.necesidades], ...previo.d };
  const tocados = () => CAMPOS.filter(k => JSON.stringify(k === 'necesidades' ? d[k] : String(d[k] || '').trim()) !== JSON.stringify(k === 'necesidades' ? antes[k] : String(antes[k] || '').trim()));
  const anotar = () => { const t = tocados(), de = o => Object.fromEntries(t.map(k => [k, o[k]])); borrador.guardar(k0, { d: de(d), antes: de(antes) }); };
  const f = (k, tipo = 'text') => h('input', { type: tipo, value: d[k] || '', oninput: e => { d[k] = e.target.value; anotar(); } });
  const nota = h('textarea', { oninput: e => { d.nota = e.target.value; anotar(); } }); nota.value = d.nota || '';
  return { titulo: 'Corregir datos', tabs: false, back: async () => {
    if (borrador.leer(k0)) { if (!await confirmar('¿Salir sin guardar?', 'Se perderán los cambios que hiciste.', 'Salir sin guardar', true)) return; borrador.borrar(k0); }
    go('ficha', id);
  }, body: h('div', {},
    campo('Nombre', f('nombre')), campo('Apellido', f('apellido')), campo('Teléfono', f('telefono', 'tel')),
    campo('Dirección', f('direccion')),
    h('h3', {}, '¿Qué necesita?'), necesidadesUI(d, anotar), campo('Nota', nota),
    h('div', { class: 'pie pila' }, h('button', { class: 'btn prim', onclick: ev => {
      if (!d.nombre.trim()) { aviso('Falta el nombre'); return; }
      intentar(ev.currentTarget, async () => {
        const t = tocados(), cambios = Object.fromEntries(t.map(k => [k, k === 'necesidades' ? d[k] : String(d[k] || '').trim()]));
        const ok = t.length ? await guardarCambios(id, g => juntar({ ...antes, ...cambios, actualizado: ver(g) + 1 }, g, antes)) : true;
        if (ok) borrador.borrar(k0);
        go('ficha', id); if (ok) aviso('Cambios guardados ✓');
      });
    } }, 'Guardar cambios'))) };
};

VISTAS.visita = id => {
  const p = personas.find(x => x.id === id && !x.eliminado); if (!p) return VISTAS.personas();
  const idVisita = DB.uid(), k0 = 'visita.' + id, previa = borrador.leer(k0) || {}; let res = previa.res || null;
  const anotar = () => borrador.guardar(k0, { res, nota: nota.value });
  const R = [['visitado', 'Se pudo visitar'], ['No estaba', 'No estaba en casa'], ['Reprogramar', 'Quedamos de ir otro día']];
  const nota = h('textarea', { placeholder: 'Ej: conversamos, oramos, quiere ir el domingo', oninput: () => anotar() }); nota.value = previa.nota || '';
  const grupo = h('div', {}, R.map(([k, t]) => h('button', { class: 'opcion', 'aria-pressed': String(res === k), onclick: e => {
    res = k; anotar(); grupo.querySelectorAll('.opcion').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true');
  } }, h('span', { class: 'caja' }, ico('tic')), h('span', {}, t))));
  return { titulo: 'Anotar visita', tabs: false, back: () => go('ficha', id), body: h('div', {},
    h('h2', {}, nombreCompleto(p)), h('h3', {}, '¿Cómo resultó?'), grupo, campo('Nota (opcional)', nota), dictado(nota),
    h('div', { class: 'pie pila' }, h('button', { class: 'btn prim', onclick: ev => {
      if (!res) { aviso('Marca cómo resultó la visita'); return; }
      intentar(ev.currentTarget, async () => {
        const ahora = Date.now();
        await DB.poner('visitas', { id: idVisita, personaId: id, fecha: ahora, resultado: res === 'visitado' ? 'Se pudo visitar' : res, nota: nota.value.trim(), por: M.nombre, creado: ahora, actualizado: ahora });
        borrador.borrar(k0);
        if (res === 'visitado') await guardarCambios(id, g => ['nuevo', 'por_visitar'].includes(g.estado) ? { estado: 'visitado' } : {}); else await cargar();
        go('ficha', id); aviso('Visita anotada ✓');
      });
    } }, 'Guardar visita'))) };
};

/* --- más --- */
const fila = (icono, titulo, sub, fn) => h('button', { class: 'fila-menu', onclick: fn }, ico(icono), h('span', { class: 'x' }, titulo, sub && h('small', {}, sub)));
VISTAS.mas = () => {
  const arch = h('input', { type: 'file', style: 'display:none', onchange: e => { importar(e.target.files[0]); e.target.value = ''; } });
  return { titulo: 'Más', tabs: true, tab: 'mas', body: h('div', {},
    h('div', { class: 'card', style: 'margin-bottom:.8rem' }, h('span', { class: 'suave' }, 'Estás como '), h('b', {}, M.nombre),
      h('div', {}, h('a', { href: '#', style: 'color:var(--pet);font-weight:700', onclick: e => { e.preventDefault(); cambiarNombre(); } }, 'Cambiar mi nombre'))),
    h('h3', {}, 'Actividad'),
    fila('bandera', actividadActual().nombre, actividades.length > 1 ? 'Toca para cambiar' : 'Toca para ver o crear otra', elegirActividad),
    h('h3', {}, 'Descargar los datos'),
    fila('tabla', 'Descargar lista de personas', 'Un archivo para Excel con todas las personas. Elige «Guardar en Archivos» o envíalo por WhatsApp.', exportarCSV),
    nubeActiva() && fila('subir', 'Actualizar ahora', nPend() ? `${nPend()} por subir` : 'Trae lo que anotaron los demás y sube lo tuyo', manual),
    h('details', { class: 'avanzado' }, h('summary', {}, 'Copias de seguridad'),
      fila('bajar', 'Guardar una copia', 'Un archivo para guardar por si acaso', exportarRespaldo),
      fila('subir', 'Abrir una copia', 'Une los datos de un archivo con los de este teléfono', () => arch.click())), arch,
    h('h3', {}, 'Cómo se ve'),
    h('div', { class: 'tam' }, [[1, 'Letra normal'], [2, 'Grande'], [3, 'Muy grande']].map(([n, t]) =>
      h('button', { 'aria-pressed': String((M.letra || 1) === n), style: `font-size:${[1, 1.15, 1.3][n - 1]}rem`, onclick: async () => { await ajuste('letra', n); aplicarLetra(); go('mas'); } }, t))),
    h('h3', {}, 'Ayuda'),
    fila('ayuda', '¿Cómo uso Pesca?', null, ayuda),
    h('p', { class: 'suave centro', style: 'margin-top:1.5rem' }, `Pesca · versión ${VERSION} · funciona sin internet`)) };
};

function ayuda() {
  const pasos = [
    ['Registrar', 'En Inicio, toca el botón grande «Registrar persona». Responde una pregunta por pantalla.'],
    ['Sin internet', 'No pasa nada: todo se guarda en tu teléfono.'],
    ['Visitar', 'En Personas, toca un nombre para llamar, escribir por WhatsApp o ver cómo llegar. Luego anota la visita.'],
    ['Respaldo', 'Los datos se guardan solos en tu teléfono. Cuando haya internet, ábrela un momento y se suben solos.'],
  ];
  const cerrar = hoja(h('h2', {}, '¿Cómo uso Pesca?'), pasos.map(([t, x], i) => h('div', { class: 'visita' }, h('b', {}, `${i + 1}. ${t}`), x)),
    h('button', { class: 'btn prim', onclick: () => cerrar() }, 'Entendido'));
}
function cambiarNombre() {
  const i = h('input', { type: 'text', value: M.nombre });
  const cerrar = hoja(h('h2', {}, 'Tu nombre'), campo('Nombre', i), h('div', { class: 'pila' },
    h('button', { class: 'btn prim', onclick: async () => { if (!i.value.trim()) return; await ajuste('nombre', i.value.trim()); cerrar(); go('mas'); } }, 'Guardar'),
    h('button', { class: 'btn', onclick: () => cerrar() }, 'Cancelar')));
}
function elegirActividad() {
  const cerrar = hoja(h('h2', {}, 'Actividad'), actividades.map(a => h('button', { class: 'opcion', 'aria-pressed': String(a.id === actividadActual().id),
    onclick: async () => { await ajuste('actividad', a.id); cerrar(); go(cur.nombre === 'mas' ? 'mas' : 'inicio'); } }, h('span', { class: 'caja' }, ico('tic')), h('span', {}, a.nombre))),
    h('button', { class: 'btn', onclick: () => { cerrar(); nuevaActividad(); } }, ico('mas2'), 'Crear otra actividad'));
}
function nuevaActividad() {
  const i = h('input', { type: 'text', placeholder: 'Ej: Visita a Castro' });
  const cerrar = hoja(h('h2', {}, 'Nueva actividad'), campo('Nombre', i), h('div', { class: 'pila' },
    h('button', { class: 'btn prim', onclick: async () => {
      if (!i.value.trim()) return; const a = { id: DB.uid(), nombre: i.value.trim(), creado: Date.now(), actualizado: Date.now() };
      await DB.poner('actividades', a); await cargar(); await ajuste('actividad', a.id); cerrar(); go('inicio'); } }, 'Crear'),
    h('button', { class: 'btn', onclick: () => cerrar() }, 'Cancelar')));
  setTimeout(() => i.focus(), 50);
}

/* ---------- sincronización con la base del equipo ---------- */
// M.base: la última versión común con la base del equipo. M.env: lo que este teléfono subió y todavía no se confirma,
// con la hora de envío. Lo que no está en ninguna de las dos falta subir. No depende de que el reloj esté bien puesto.
// Lo subido no pasa a ser común hasta volver a bajarlo pasado un margen: si otro teléfono lo pisó justo entonces, se junta de nuevo.
const TIPOS = ['personas', 'visitas', 'actividades'], MARGEN = 120000;
let subiendo = false, fallo = false, tSubida = null, tOk = 0, tVuelta = 0, enCurso = null;
const tresTipos = () => ({ personas: {}, visitas: {}, actividades: {} });
const base = () => M.base || (M.base = tresTipos()), enviado = () => M.env || (M.env = tresTipos());
const ver = x => (x && (x.actualizado || 1)) || 0;
const enTelefono = () => ({ personas, visitas, actividades });
const falta = (k, x) => ver(base()[k][x.id]) < ver(x) && (enviado()[k][x.id] || [])[0] !== ver(x);
const pendientes = () => { const T = enTelefono(); return Object.fromEntries(TIPOS.map(k => [k, T[k].filter(x => falta(k, x))])); };
const nPend = () => { if (!nubeActiva() || !M.base) return 0; const x = pendientes(); return x.personas.length + x.visitas.length; };
function programarSubida() { clearTimeout(tSubida); tSubida = setTimeout(async () => { if (enCurso) await enCurso; if (TIPOS.some(k => pendientes()[k].length)) sincronizar(); }, 1500); }

// Dos personas corrigieron la misma ficha sin señal: se conservan los cambios de ambas.
// Si tocaron el mismo dato, queda el más reciente; en la nota quedan las dos.
const renglones = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
function juntarNota(mia, suya, comun) {
  const m = renglones(mia), s = renglones(suya), c = renglones(comun);
  const quedan = s.filter(x => !c.includes(x) || m.includes(x));
  return [...quedan, ...m.filter(x => !s.includes(x) && !c.includes(x))].join('\n');
}
function juntar(mia, suya, comun) {
  const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), out = { ...suya }, mando = ver(mia) > ver(suya);
  for (const k of new Set([...Object.keys(mia), ...Object.keys(suya)])) {
    if (k === 'actualizado' || !(k in mia) || igual(mia[k], suya[k]) || igual(mia[k], comun[k])) continue;
    if (igual(suya[k], comun[k])) out[k] = mia[k];
    else if (k === 'nota' && mia.nota && suya.nota) out.nota = juntarNota(mia.nota, suya.nota, comun.nota);
    else if (k === 'necesidades') out[k] = [...new Set([...(suya[k] || []), ...(mia[k] || [])])];
    else if (mando) out[k] = mia[k];
  }
  // si no aporta nada nuevo queda la que llegó, tal cual: así los teléfonos dejan de subir
  if (Object.keys(out).every(k => igual(out[k], suya[k]))) return suya;
  out.actualizado = Math.max(Date.now(), ver(mia) + 1, ver(suya) + 1);
  return out;
}
const valido = x => x && typeof x === 'object' && typeof x.id === 'string' && x.id;
const masNuevo = (ya, x) => !ya || (x.actualizado || 0) > (ya.actualizado || 0) ? x : null;
// Qué queda en el teléfono (ya) cuando la base trae x. comun es la última versión que ambos compartieron.
function decidirPersona(ya, x) {
  const comun = base().personas[x.id];
  if (!ya || (comun && ver(ya) < ver(comun))) return x;   // lo del teléfono quedó atrás: nunca se sube encima
  if (ver(x) === ver(ya) || (comun && ver(x) === ver(comun))) return null;
  if (ya.eliminado && x.eliminado) return x;
  // Borrar vale para todos, aunque otro la haya corregido sin saberlo. Solo «Recuperarla» la trae de vuelta.
  if (ya.eliminado) return comun && !comun.eliminado ? { ...ya, actualizado: Math.max(Date.now(), ver(ya) + 1, ver(x) + 1) } : masNuevo(ya, x);
  if (x.eliminado) {
    if ((M.recup || {})[x.id]) return { ...ya, actualizado: Math.max(Date.now(), ver(ya) + 1, ver(x) + 1) };
    return comun && comun.eliminado ? masNuevo(ya, x) : x;
  }
  if (!comun || comun.eliminado) return masNuevo(ya, x);
  if (ver(ya) !== ver(comun)) return juntar(ya, x, comun);
  // sin cambios propios: vale lo de la base, salvo que alguien haya subido una versión más vieja encima
  return ver(x) > ver(comun) ? x : juntar(ya, x, {});
}
async function mezclarNube(d) {
  if (!d || typeof d !== 'object' || !('personas' in d)) throw new Error('respuesta incompleta');
  const llega = Object.fromEntries(TIPOS.map(k => [k, (Array.isArray(d[k]) ? d[k] : []).filter(valido)]));
  const g = await DB.leerMeta(); for (const k of ['base', 'env', 'recup']) if (g[k]) M[k] = g[k];   // por si hay otra pestaña abierta
  const B = base(), E = enviado(), ahora = Date.now();
  let n = await DB.mezclar('actividades', llega.actividades, masNuevo);
  n += await DB.mezclar('personas', llega.personas, decidirPersona);
  if (n) await cargar(false);
  const muertas = new Set(personas.filter(p => p.eliminado).map(p => p.id));
  n += await DB.mezclar('visitas', llega.visitas.filter(v => !muertas.has(v.personaId)), masNuevo);
  for (const k of TIPOS) {
    const estan = new Set();
    for (const x of llega[k]) {
      estan.add(x.id);
      const e = E[k][x.id], fresco = e && ahora - e[1] < MARGEN && ahora >= e[1];
      if (fresco && B[k][x.id] && (e[0] === ver(x) || ver(x) === ver(B[k][x.id]))) continue;   // corrección recién subida: todavía no se da por común
      B[k][x.id] = k === 'personas' ? x : { actualizado: ver(x) }; delete E[k][x.id];
      if (k === 'personas' && !x.eliminado && M.recup) delete M.recup[x.id];
    }
    // subido pero no aparece: se vuelve a subir. Y si la base se vació entera, los teléfonos la reponen.
    for (const id in E[k]) if (!estan.has(id) && !(ahora - E[k][id][1] < MARGEN && ahora >= E[k][id][1])) delete E[k][id];
    if (!llega[k].length) B[k] = {};
  }
  await DB.ponerVarios([['meta', { k: 'base', v: B }], ['meta', { k: 'env', v: E }], ['meta', { k: 'recup', v: M.recup || {} }]]);
  // las visitas de alguien borrado se quitan del teléfono solo cuando la base ya las tiene
  const sobran = visitas.filter(v => muertas.has(v.personaId) && ver(B.visitas[v.id]) === ver(v));
  if (sobran.length) await DB.ponerVarios(sobran.map(v => ['visitas', { borrar: v.id }]));
  if (n || sobran.length) await cargar(false);
  return n;
}
// Primero baja y junta, después sube: así nunca se manda una ficha vieja encima de una más nueva.
// Al final baja otra vez, para ver si otro teléfono subió la misma ficha al mismo tiempo.
async function vuelta() {
  try {
    if (await mezclarNube(await bajarTodo())) repintar();
    const x = pendientes();
    if (TIPOS.some(k => x[k].length)) {
      subiendo = true; repintar();
      const malos = await subirLote(x, M.dispositivo, async (k, regs) => {
        const E = enviado(); for (const r of regs) E[k][r.id] = [ver(r), Date.now()];
        await ajuste('env', E);
      });
      fallo = malos > 0;
      if (!malos) { tOk = Date.now(); setTimeout(repintar, 3100); }
      await new Promise(r => setTimeout(r, 300 + Math.random() * 900));
      try { if (await mezclarNube(await bajarTodo())) repintar(); if (!malos && TIPOS.some(k => pendientes()[k].length)) programarSubida(); } catch { /* ya subió; se revisa en la próxima vuelta */ }
    } else fallo = false;
    tVuelta = Date.now();
    return !fallo;
  } catch (e) { fallo = true; return false; }
  finally { subiendo = false; }
}
async function sincronizar(avisar) {
  if (!nubeActiva() || !navigator.onLine) return false;
  if (!enCurso) enCurso = vuelta().finally(() => { enCurso = null; repintar(); });
  const ok = await enCurso;
  if (avisar === true) aviso(ok ? 'Todo al día ✓' : nPend() ? 'No se pudo subir todo. Sigue guardado en este teléfono.' : 'No se pudo actualizar. Revisa tu señal.');
  return ok;
}
function botonSync() {
  if (!nubeActiva()) return null;
  const n = nPend();
  const mini = (cls, txt, fn, dis) => h('button', { class: 'mini ' + cls, onclick: fn, disabled: dis }, ico('refrescar'), txt);
  if (subiendo) return mini('', 'Subiendo…', null, true);
  if (tOk && Date.now() - tOk < 3000) return mini('ok', 'Subido ✓', () => {});
  if (n > 0) return mini('pend', `${n} por subir`, () => manual());
  return mini('', 'Actualizar', () => manual());
}
function manual() {
  if (!navigator.onLine) { aviso(nPend() ? 'Sin internet por ahora. Se subirá solo cuando vuelva.' : 'Sin internet, pero no hay nada pendiente.'); return; }
  aviso('Actualizando…'); sincronizar(true);
}
window.addEventListener('online', () => { repintar(); sincronizar(); });
window.addEventListener('offline', repintar);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); });
// Cada 2 minutos; con una lista muy grande y nada por subir, cada 10, para cuidar los datos del plan.
setInterval(() => { if (!document.hidden && (nPend() || Date.now() - tVuelta > (personas.length > 300 ? 6e5 : 1e5))) sincronizar(); }, 120000);

/* ---------- respaldo en archivo (extra), importación y planilla ---------- */
const hoyStr = () => new Date().toLocaleDateString('sv-SE');
async function entregarArchivo(nombre, texto, tipo) {
  const file = new File([texto], nombre, { type: tipo });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nombre }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: nombre }); document.body.append(a); a.click(); a.remove();
  return true;
}
async function exportarRespaldo() {
  const data = { app: 'pesca', version: 1, exportado: Date.now(), por: M.nombre, actividades, personas, visitas };
  if (await entregarArchivo(`pesca-respaldo-${hoyStr()}.json`, JSON.stringify(data), 'application/json')) {
    aviso('Respaldo guardado ✓');
  }
}
async function importar(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'pesca') throw new Error('no es de Pesca');
    const L = k => (Array.isArray(d[k]) ? d[k] : []).filter(valido);
    let nuevos = 0, actualizados = 0;
    const decidir = (ya, x) => { const v = masNuevo(ya, x); if (v) { if (ya) actualizados++; else nuevos++; } return v; };
    await DB.mezclar('actividades', L('actividades'), decidir);
    await DB.mezclar('personas', L('personas'), decidir);
    await cargar(false);
    const muertas = new Set(personas.filter(p => p.eliminado).map(p => p.id));
    await DB.mezclar('visitas', L('visitas').filter(v => !muertas.has(v.personaId)), decidir);
    await cargar();
    go('mas'); aviso(`Listo: ${nuevos} nuevos y ${actualizados} actualizados`);
  } catch (e) { aviso('Ese archivo no es un respaldo de Pesca'); }
}
async function exportarCSV() {
  await Promise.race([sincronizar(), new Promise(r => setTimeout(r, 6000))]);
  // Un texto que empieza con = + - @ Excel lo toma como fórmula; el teléfono va con espacios para que no lo vuelva número.
  const q = s => { const t = String(s ?? ''); return '"' + (typeof s === 'string' && /^[=+\-@\t]/.test(t) ? "'" + t : t).replace(/"/g, '""') + '"'; };
  const tel = t => { const n = waNum(t); return n.length === 11 && n.startsWith('569') ? `9 ${n.slice(3, 7)} ${n.slice(7)}` : t; };
  const cab = ['Actividad', 'Nombre', 'Apellido', 'Teléfono', 'Dirección', 'Referencia', 'Latitud', 'Longitud', 'Necesidades', 'Estado', 'Nota', 'Registrado por', 'Fecha registro', 'N° visitas', 'Última visita'];
  const filas = vivas().sort((a, b) => a.creado - b.creado).map(p => {
    const vs = visitas.filter(v => v.personaId === p.id).sort((a, b) => b.fecha - a.fecha);
    return [(actividades.find(a => a.id === p.actividadId) || {}).nombre, p.nombre, p.apellido, tel(p.telefono), p.direccion, p.referencia, p.lat, p.lng,
      p.necesidades.map(nombreNecesidad).join(' / '), ESTADOS[p.estado][0], p.nota, p.registradoPor, new Date(p.creado).toLocaleString('es-CL'), vs.length, vs[0] ? new Date(vs[0].fecha).toLocaleString('es-CL') : ''];
  });
  await entregarArchivo(`pesca-personas-${hoyStr()}.csv`, '﻿' + [cab, ...filas].map(f => f.map(q).join(';')).join('\r\n'), 'text/csv');
}

/* ---------- inicio de la app ---------- */
(async function iniciar() {
  M = await DB.leerMeta(); await cargar();
  // Chiloé ya no va: se saca si no tiene personas, para que nadie se confunda.
  const chiloe = actividades.find(a => a.id === 'act-chiloe');
  if (chiloe && !personas.some(p => p.actividadId === 'act-chiloe') && actividades.length > 1) {
    await DB.borrar('actividades', 'act-chiloe'); await cargar();
    if (M.actividad === 'act-chiloe') await ajuste('actividad', 'act-pintana');
  }
  if (!actividades.length) {
    const t = Date.now();
    await DB.poner('actividades', { id: 'act-pintana', nombre: 'La Pintana', creado: t, actualizado: t });
    await cargar();
  }
  if (!M.actividad) await ajuste('actividad', actividades[0].id);
  if (!M.primerUso) await ajuste('primerUso', Date.now());
  if (!M.dispositivo) await ajuste('dispositivo', DB.uid());
  aplicarLetra();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator) {
    const habia = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia) hayNueva = true; });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
      r.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
    }).catch(() => {});
  }
  go(M.nombre ? 'inicio' : 'bienvenida'); sincronizar();
})().catch(e => {
  console.error(e);
  $app.replaceChildren(h('div', { class: 'pila' }, h('h2', {}, 'Pesca no pudo abrir tus datos'),
    h('p', {}, 'No borres la app: lo que anotaste sigue en el teléfono. Cierra Pesca por completo y ábrela de nuevo. Si se repite, reinicia el teléfono.'),
    h('button', { class: 'btn prim', onclick: () => location.reload() }, 'Intentar de nuevo')));
});
