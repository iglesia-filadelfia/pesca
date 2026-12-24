# Pesca

PWA para registrar personas que necesitan visitación o quieren acercarse a la iglesia. Funciona 100 % sin internet.
HTML/CSS/JS sin build. Datos en IndexedDB (en el teléfono). Sin PIN ni código de equipo: solo pide el nombre la primera vez.

- Probar local: `python3 -m http.server 8731` y abrir http://localhost:8731 (el service worker necesita http://localhost o https)
- Plan completo: `PLAN.md` · Logo (ichthys) generado con `assets/fuente/generar-logo.py icons`
- Para cambiar el ícono: subir a `v4` en los nombres (iOS cachea por URL) y actualizar `index.html`, `manifest.webmanifest` y `sw.js`.
- Tras cambiar archivos: subir `CACHE` en `sw.js`.

## Versión 1.9 (24/12/2026): que no se pierda ningún dato
- Sincronizar baja todo, junta y después sube. No depende de la hora del teléfono: `meta.base` guarda la última versión común de cada registro y `meta.env` lo que se subió y falta confirmar; lo que no está en ninguna de las dos queda pendiente. Lo subido pasa a ser común al volver a bajarlo pasados 2 minutos: así, si dos teléfonos suben la misma ficha a la vez, se vuelve a juntar.
- Borrar gana sobre una corrección hecha sin saberlo; solo «Recuperarla» la trae de vuelta (`meta.recup`).
- Si la base aparece vacía, los teléfonos la reponen. Para sacar a alguien hay que borrarlo desde la app, no desde el panel.
- Dos correcciones de la misma ficha sin señal se juntan por campo (`juntar` en `js/app.js`); en la nota quedan ambas.
- Borrar y «Deshacer» dejan una marca (`eliminado`), nunca un hueco: un hueco volvería desde la nube.
- Lo que se está escribiendo queda en `localStorage` (`pesca.borrador.*`).
- El `sw.js` borra solo cachés `pesca-*` y no se actualiza archivo por archivo: sin subir `CACHE`, los teléfonos no reciben los cambios.
- Al probar en local, impedir el acceso a `*.supabase.co`: si no, los datos de prueba llegan a la lista real.

## Versión 1
Registro en 5 pasos + registro rápido, personas con búsqueda y filtros, ficha (llamar, WhatsApp, cómo llegar), estados, visitas,
actividades, respaldo en archivo `.json` (compartir/guardar), importar y unir respaldos sin duplicar, planilla CSV para Excel,
letra normal/grande/muy grande, aviso de duplicados por teléfono, borrar persona (no resucita al importar).

## Pendiente
Mapa, tablero de coordinación, asignar visitas, PDF por sector.
