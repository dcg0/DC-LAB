<p align="center">
  <img src="client/public/dclab-cover.png" alt="Portada de DC-LAB: proyectos ESP32 y simulador" width="100%">
</p>

<p align="center">
  <img src="client/public/dclab-icon.png" alt="Icono de la aplicación DC-LAB" width="96">
</p>

<p align="center">
  <a href="https://github.com/dcg0/DC-LAB/actions/workflows/ci.yml"><img src="https://github.com/dcg0/DC-LAB/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/dcg0/DC-LAB/actions/workflows/security.yml"><img src="https://github.com/dcg0/DC-LAB/actions/workflows/security.yml/badge.svg" alt="Static security checks"></a>
  <a href="https://github.com/dcg0/DC-LAB/actions/workflows/dynamic/github-code-scanning/codeql"><img src="https://github.com/dcg0/DC-LAB/actions/workflows/dynamic%2Fgithub-code-scanning%2Fcodeql/badge.svg" alt="CodeQL"></a>
  <a href="https://github.com/dcg0/DC-LAB/blob/main/LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-green?style=flat" alt="Licencia MIT"></a>
</p>

<h1 align="center">DC-LAB</h1>

<p align="center"><strong>Laboratorio visual de electrónica en el navegador.</strong></p>

DC-LAB es un prototipo educativo para armar circuitos de forma visual, editar un ejemplo de código Arduino y observar una demostración sencilla del estado de los LEDs.

> **Alcance de hardware:** la portada menciona ESP32, pero el laboratorio disponible actualmente representa una placa Arduino Uno y no emula hardware ESP32.
>
> **Importante:** la demostración no compila ni ejecuta firmware real, no modela el comportamiento eléctrico del circuito y no controla hardware físico. La placa Arduino Uno y los componentes son representaciones visuales.

## Qué puedes hacer

- Añadir, mover, seleccionar y eliminar componentes en un canvas con cuadrícula y zoom.
- Conectar terminales y explorar una biblioteca inicial con LED, resistencia, pulsador, sensor DHT22 y zumbador.
- Empezar desde tres plantillas: LED parpadeante, pulsador + LED o circuito vacío; cada proyecto nuevo recibe IDs propios para sus componentes y conexiones.
- Deshacer y rehacer hasta 50 cambios. Cada arrastre de un componente se registra como una sola acción. Atajos: `Ctrl/Cmd + Z` y `Ctrl/Cmd + Shift + Z`.
- Editar un sketch de ejemplo Blink en el editor de código.
- Iniciar, pausar y reiniciar la demostración: `delay(n)` marca el ritmo visual de los LEDs y la consola local registra eventos. Solo se encienden visualmente los LEDs que están en la misma red de cables que el pin D13.
- Guardar varios proyectos en el navegador e importar o exportar proyectos JSON.
- Usar controles de teclado y una interfaz responsive en español.

La indicación de conexión a D13 sigue la red de cables del dibujo: sirve como pista visual, no valida polaridad, resistencias, continuidad eléctrica ni el funcionamiento del sketch.

## Empezar

Necesitas Node.js y pnpm.

```bash
pnpm install
pnpm dev
```

El servidor de desarrollo usa el puerto `3000`, salvo que el entorno defina `PORT`.

Para comprobar el proyecto y preparar la versión de producción:

```bash
pnpm check
pnpm test
pnpm build
pnpm start
```

## Simulador en línea y publicación

Abre el laboratorio en **https://dcg0.github.io/DC-LAB/**. GitHub Pages publica los archivos estáticos desde la raíz de `main`.

Después de modificar el simulador, regenera los archivos de la web con `pnpm prepare:pages` y confirma tanto el código fuente como los archivos generados en el mismo commit. Los archivos de `dclab-assets/`, `api/platform/config.js`, `index.html`, las imágenes de la raíz y `.nojekyll` son parte de la publicación; no edites los archivos generados a mano. El script sustituye el contenido de `dclab-assets/`.

## Guardado y privacidad

Los borradores y proyectos guardados se almacenan en `localStorage` del navegador actual. No se sincronizan entre dispositivos. Exporta el proyecto JSON si quieres conservar una copia fuera del navegador. La importación valida el formato y las conexiones antes de cargar el proyecto, y rechaza archivos mayores de 1 MB.

## Alcance

DC-LAB se encuentra en una primera etapa educativa. La demostración interpreta `delay(n)` para alternar visualmente los LEDs conectados a la red del pin D13 y registrar eventos; no interpreta realmente `setup()` o `loop()`, ni compila o emula código para Arduino, ESP32 u otras placas.

## Tecnologías

React 19, TypeScript, Vite, Express, tRPC y Drizzle.

## Estructura principal

- `client/src/pages/Home.tsx`: laboratorio interactivo y controles de edición.
- `client/src/lib/project-history.ts`: historial undo/redo y agrupación de movimientos.
- `client/src/lib/starter-templates.ts`: catálogo y creación de plantillas.
- `client/src/lib/circuit-indicators.ts`: detección visual de LEDs en la red conectada a D13.
- `client/src/lib/project-model.ts`: formato y validación de proyectos.
- `client/src/lib/project-storage.ts`: guardado local.
- `client/src/lib/*.test.ts`: pruebas de modelo, historial, plantillas y conexiones visuales.
- `architecture.md`: arquitectura, dirección visual y assets de marca.
- `requirements.md`: alcance y criterios de aceptación de la primera etapa.

## Seguridad y mantenimiento

El `.gitignore` de este repositorio es la base universal para los repositorios hermanos de DC-LAB; cada uno la adapta conservando sus reglas específicas.

**Dependabot — `picomatch`:** la ejecución [51546881142](https://github.com/dcg0/DC-LAB/actions/runs/51546881142) no pudo aplicar la actualización de seguridad. Al comprobar el registro npm, `4.0.7` es la versión más reciente de la serie 4.x y el propio informe de Dependabot marca esa serie hasta `4.0.7` como afectada; todavía no hay una versión corregida compatible disponible. Se conserva el rango compatible sin forzar un cambio mayor y se revisará cuando exista una versión parcheada.

## Marca

DC-LAB es una marca independiente. Arduino es una marca de Arduino AG; su nombre identifica la placa representada en esta demostración.
> **Nota:** el `.gitignore` de este repositorio sigue el estándar universal de DC-LAB, adaptado a este proyecto conservando sus reglas específicas.
