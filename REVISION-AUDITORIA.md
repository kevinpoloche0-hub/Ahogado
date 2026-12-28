# AHOGADO — Revisión técnica y cambios

Fecha de revisión: 28 de diciembre de 2026.

## Estado de la lógica de partida

La secuencia implementada y probada es:

1. El jugador designado como `asker` envía la pregunta.
2. El otro jugador envía la respuesta.
3. Solo quien preguntó puede emitir el veredicto.
4. `Sí` (`true`) acepta la respuesta y no sube el agua.
5. `No` (`false`) sube el agua del jugador que respondió: 12–18 % o 30 % en una MEGA OLA.
6. Si el agua del jugador que respondió llega al 100 %, gana quien juzgó; si no, el turno de pregunta pasa al otro jugador.
7. La revancha requiere a los dos jugadores y alterna quién empieza.

No se encontró un error en el orden central de pregunta → respuesta → veredicto. Se añadieron pruebas que cubren ambos resultados, permisos, alternancia y límites.

## Correcciones aplicadas

- Se corrigió la limpieza del banner de victoria al comenzar una revancha.
- Se protegieron las operaciones de almacenamiento local para que no bloqueen la aplicación en ciertos WebView.
- Se endurecieron las validaciones de turno, fase, jugador, texto y tipo de veredicto.
- Se alineó la interfaz con el significado de Sí/No y se agregaron validaciones antes de enviar preguntas y respuestas.
- Se normalizaron las respuestas de Socket.IO y se habilitó reconexión automática.
- Se preparó una presentación de 15 segundos en primera apertura y una pantalla de 3 segundos en aperturas posteriores.
- Se añadió una pantalla de carga al entrar a partida, animada y conectada al progreso real de Phaser.
- Se rediseñaron las pantallas de inicio, selección de personaje, sala de espera y partida.
- Se ajustó la carga de retratos para descargar solo los dos personajes seleccionados.
- Se difirió la descarga de audio hasta el momento de reproducción.
- El servidor ahora transmite archivos por flujo, admite rangos HTTP para MP4/WebM, establece MIME de vídeo y aplica caché a recursos.

## Pendientes y límites

- El ZIP original no contenía el vídeo. El reproductor espera `client/public/intro/ahogado-intro.mp4`. Sin ese archivo se utiliza una presentación alternativa breve para que el juego no se bloquee.
- La compilación Vite no se pudo verificar en este entorno porque `vite` no quedó instalado: `npm ci` no terminó y `npm run build` devolvió `vite: not found`.
- Antes de publicar en internet, configura `CORS_ORIGIN` con los dominios permitidos. El servidor todavía no incorpora rate limiting general para creación de salas y eventos.
- Las salas siguen almacenándose en memoria; reiniciar el servidor termina las partidas activas.

## Validación ejecutada

- `npm test`: 12 aprobadas, 0 fallidas.
- `node --check` sobre los archivos JavaScript: correcto.
- Revisión automática de referencias de IDs entre `main.js` e `index.html`: sin referencias ausentes.
