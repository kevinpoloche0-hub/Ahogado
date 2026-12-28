# AHOGADO — Cambios de esta revisión

## Interfaz y entrada
- Se rediseñó la pantalla principal con jerarquía visual nueva, selección de personaje, creación de sala y acceso por código.
- Se rediseñó la sala de espera con código destacado y acción de invitación.
- Se incorporó una pantalla de carga al entrar a una partida, con progreso real del cargador de Phaser y una animación de agua.
- Se preparó la reproducción de `client/public/intro/ahogado-intro.mp4`: se muestra una sola vez durante 15 segundos; los siguientes arranques muestran una presentación de 3 segundos.
- Si el vídeo todavía no existe o falla, se muestra una presentación alternativa breve y la aplicación continúa sin quedarse bloqueada.

## Lógica y fiabilidad
- Se reforzaron las validaciones del motor: índice de jugador, turno, fase, textos vacíos y tipo booleano del veredicto.
- Preguntas y respuestas se limitan a 200 caracteres Unicode sin cortar pares sustitutos de emojis.
- El botón Sí acepta la respuesta sin subir el agua; No aplica una subida de 12–18 % o una MEGA OLA de 30 %.
- El turno se alterna después del veredicto y la revancha alterna al jugador que empieza.
- Se corrigió el rótulo de victoria que podía permanecer visible al empezar una revancha.
- Se protegió el uso de `localStorage` en entornos WebView o navegadores que lo bloqueen.
- Se normalizaron las respuestas de red y se mejoraron los mensajes de validación de entrada.
- Se reforzó la resolución de rutas del servidor y se añadieron tipos MIME para vídeo.

## Eficiencia
- Phaser carga únicamente los retratos de los dos personajes presentes en la partida, no los cuatro grupos completos.
- Los sonidos se cargan bajo demanda y no durante el arranque del menú.
- Los archivos compilados de Vite reciben caché inmutable; los recursos públicos se almacenan temporalmente en caché.

## Pruebas
- `npm test`: 12 pruebas aprobadas.
- Se comprueban los dos veredictos, la alternancia de turnos, los permisos, MEGA OLA, límites del agua, límites de texto, revancha y reconexión.
- Los archivos JavaScript superan `node --check`.
- La compilación de Vite debe verificarse con `npm ci && npm run build` en Termux: la instalación de dependencias no terminó en este entorno.

## Recurso de vídeo pendiente
- El ZIP no contiene aún el vídeo de 15 segundos. Coloca el archivo final en `client/public/intro/ahogado-intro.mp4`.
