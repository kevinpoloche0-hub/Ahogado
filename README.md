# AHOGADO

Duelo de preguntas para dos jugadores. Una persona pregunta, la otra responde y quien preguntó decide si acepta la respuesta. Cada respuesta incorrecta eleva el agua entre 12 y 18 %; una de cada ocho puede provocar una MEGA OLA de 30 %.

## Ejecutar en local

Requiere Node.js 22.12 o posterior.

```bash
npm ci
npm test
npm run build
npm start
```

Abre `http://localhost:3000`. El servidor sirve `dist/` y Socket.IO desde el mismo origen. Para desarrollo con Vite usa dos terminales: `npm start` y `npm run dev`; abre la dirección que muestre Vite.

Para probar dos jugadores, utiliza una ventana normal y otra de incógnito o dos dispositivos conectados al mismo servidor.

## Entrada e interfaz

- En la primera apertura se intenta reproducir una introducción de 15 segundos; comienza silenciada para permitir la reproducción automática y permite activar su sonido con un control en pantalla.
- En siguientes aperturas aparece una presentación de 3 segundos.
- Al entrar a una partida se muestra una pantalla de carga animada con el porcentaje real de recursos de Phaser.
- Si el vídeo no está presente, la app usa una presentación alternativa breve y continúa al menú.

### Vídeo de introducción

Copia el vídeo final en esta ruta exacta:

`client/public/intro/ahogado-intro.mp4`

Formato recomendado: MP4 H.264, orientación vertical 1080 × 1920, duración de 15 segundos. El nombre del archivo debe coincidir exactamente.

## Pruebas

```bash
npm test
```

La suite cubre el orden y cambio de turnos, permisos para preguntar/responder/juzgar, decisiones Sí/No, penalizaciones, MEGA OLA, límite de agua, caracteres Unicode, revancha, salas y reconexión.

## Publicar online

1. Sube el proyecto a GitHub.
2. Crea un servicio Node con build `npm ci && npm run build` y start `npm start`.
3. Configura `PORT` si el proveedor lo requiere.
4. Define `CORS_ORIGIN` con los orígenes permitidos en producción; evita `*` cuando publiques la app.
5. Para generar el APK, define `VITE_SERVER_URL=https://TU_SERVIDOR` antes de compilar el cliente.

Las salas viven en memoria: al reiniciar el servidor se pierden. Las salas sin jugadores conectados caducan a los 10 minutos.

## APK desde Termux

Trabaja dentro del almacenamiento privado de Termux (`$HOME`), no en `/sdcard`, para evitar fallos de symlinks y permisos de npm. La carpeta nativa Android se genera con Capacitor después de instalar dependencias y compilar el cliente.

## Generar APK desde Termux

Ejecuta todo desde la copia privada del proyecto en `$HOME`, no desde `/storage/emulated/0`.

```bash
pkg install nodejs-lts openjdk-21 aapt2 unzip
export ANDROID_HOME=$HOME/android-sdk
$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager "platforms;android-36" "build-tools;36.0.0" "platform-tools"
npm ci
printf 'VITE_SERVER_URL=https://TU_SERVIDOR\n' > .env
npm run build
[ -d android ] || npx cap add android
npx cap sync android
```

Para que Gradle encuentre el `aapt2` de Termux, añade su ruta a `android/gradle.properties` una sola vez:

```bash
if ! grep -q '^android.aapt2FromMavenOverride=' android/gradle.properties; then
  printf '\nandroid.aapt2FromMavenOverride=%s/bin/aapt2\n' "$PREFIX" >> android/gradle.properties
fi
```

Después compila:

```bash
cd android
./gradlew assembleDebug
```

El APK de depuración queda en `android/app/build/outputs/apk/debug/app-debug.apk`. Esta ruta de compilación debe probarse en el dispositivo; no se ha validado en esta revisión.
