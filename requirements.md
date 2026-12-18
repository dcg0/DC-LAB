# Requisitos de producto — DC-LAB

## Objetivo
Crear una aplicación web de laboratorio de electrónica llamada **DC-LAB**, con interfaz propia y en español, inspirada en la categoría de simuladores de circuitos de Wokwi sin copiar su marca, diseño, código o recursos.

## Primera etapa aprobada
- Editor visual de circuitos con canvas cuadriculado y una placa Arduino Uno estilizada.
- Biblioteca de componentes sencillos, con acción para agregarlos al canvas.
- Componentes seleccionables y movibles con puntero.
- Conexiones entre terminales creadas mediante selección de dos nodos; edición y borrado de conexiones/componentes.
- Editor de código con un ejemplo Blink.
- Controles iniciar, pausar y reiniciar una demostración de simulación.
- La demostración alterna el estado visual del LED usando el intervalo `delay(...)` como temporizador y muestra mensajes en consola serial; debe indicar claramente que es una simulación demostrativa, no emulación de firmware.
- Panel de consola serial con historial y control de visibilidad/limpieza.
- Guardar y abrir varios proyectos en el navegador, con borrador local; importar y exportar el esquema JSON del cliente.
- Interfaz responsive para escritorio y móvil, con etiquetas y mensajes en español.

## Persistencia y privacidad
- Los proyectos de esta etapa se guardan en el almacenamiento local del navegador del usuario.
- No exigir cuenta ni enviar el código/circuito a un servidor para utilizar el editor.
- La base de datos administrada no se modifica durante esta etapa.

## Funciones fuera de esta etapa
- Compilación o emulación real de firmware (Arduino, AVR, ESP32, STM32, Pico, MicroPython, Rust u otros).
- Modelos fieles de periféricos o catálogo masivo; placas adicionales más allá de la ilustración de muestra.
- Wi‑Fi, MQTT, HTTP desde hardware simulado, analizador lógico, GDB, chips personalizados, compartir/coeditar en tiempo real, IDE/CLI de VS Code y colaboración con cuentas.
- Afirmar equivalencia técnica o compatibilidad completa con Wokwi.

## Criterios de aceptación
1. La página raíz presenta la marca DC-LAB y un entorno de trabajo completo en español.
2. El usuario puede añadir y mover componentes en el canvas; puede crear una conexión al seleccionar dos terminales.
3. Ejecutar, pausar y reiniciar modifica el estado visible del LED y los mensajes de la consola.
4. Guardar y volver a abrir un proyecto preserva título, código, componentes y conexiones en el mismo navegador.
5. La exportación/importación JSON funciona sin autenticación.
6. En pantallas estrechas, el editor sigue siendo operable mediante cambio entre canvas y código.
7. La interfaz explica que la simulación es demostrativa y no representa compilación/ejecución de firmware real.
8. Los proyectos guardados e importados se validan antes de entrar al estado de la aplicación; un archivo dañado o incompatible no reemplaza el circuito abierto.
9. El indicador de guardado refleja el resultado real de `localStorage` y comunica errores de cuota o acceso.
10. El zoom del navegador permanece disponible; componentes, terminales y cables principales se pueden alcanzar y operar con teclado.
