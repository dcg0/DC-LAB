# DC-LAB — Arquitectura y dirección visual

## Opciones de estilo consideradas

- Taller de instrumentos cálido, con grafito, crema y acentos lima: 0.04.
- Consola industrial editorial con superficies carbón y acento coral eléctrico: 0.03.
- Laboratorio retrofuturista CRT con verde fósforo y ámbar: 0.02.

**Dirección elegida:** taller de instrumentos cálido, reinterpretado como una mesa de trabajo digital moderna.

## Diseño

- **Movimiento:** utilitario editorial de instrumentos de laboratorio; combina una mesa cuadriculada de taller con controles inspirados en equipo de medición contemporáneo.
- **Principios:** la zona de circuito tiene prioridad; cada estado del simulador se comunica de forma visible; controles esenciales permanecen a mano; las instrucciones usan español claro y directo.
- **Color:** superficies claras marfil y gris piedra para la herramienta, área de circuito grafito con cuadrícula tenue, verde lima para ejecutar/estado activo, turquesa para conexiones y coral para advertencias. Evitar el azul como color dominante.
- **Composición:** IDE de tres zonas —paleta, mesa de circuitos y editor de código— con consola inferior. En móvil se convierte en una navegación por pestañas y paneles apilados.
- **Elementos de firma:** marca DC/LAB enmarcada como etiqueta de equipo; canvas oscuro cuadriculado; trazas de conexión turquesa con terminales circulares.
- **Interacción:** los componentes se añaden desde la biblioteca y se mueven en el canvas; las conexiones se crean haciendo clic en dos terminales. La selección y las acciones de edición se reflejan en tiempo real.
- **Animación:** transiciones discretas y cortas para botones/paneles; LED con brillo contenido al ejecutar; evitar movimiento decorativo continuo.
- **Tipografía:** Inter para interfaz y JetBrains Mono/monospace para código, terminales y datos técnicos.
- **Esencia de marca:** un banco de pruebas accesible y visual para construir y entender electrónica en el navegador; personalidad precisa, curiosa y cercana.
- **Voz:** microcopy breve en español. Ejemplos: «Arma el circuito. Prueba la idea.» y «La simulación está lista para recibir cambios.»
- **Marca:** la portada `client/public/dclab-cover.png` presenta la identidad visual; el icono `client/public/dclab-icon.png` se usa como favicon y en accesos de inicio de iOS.
- **Color distintivo:** verde lima eléctrico sobre carbón.

## Arquitectura de la aplicación

- **Cliente:** React 19 + TypeScript + Vite. La vista de laboratorio está en `client/src/pages/Home.tsx`; esquema, decodificación y validación de proyectos en `client/src/lib/project-model.ts`; persistencia local en `client/src/lib/project-storage.ts`; estilos en `client/src/index.css`.
- **Estado del editor:** React state para placa, código, componentes, conexiones, consola, selección y simulación. El historial se gestiona en `client/src/lib/project-history.ts`, conserva hasta 50 pasos y agrupa los movimientos consecutivos de un componente.
- **Plantillas iniciales:** `client/src/lib/starter-templates.ts` proporciona una plantilla vacía, un LED parpadeante y un circuito de pulsador + LED. Al crear cada proyecto se regeneran los IDs de proyecto, componentes y cables, y se remapean las conexiones.
- **Editor visual:** SVG interactivo con placa estilizada, terminales, componentes vectoriales, cables y cuadrícula; permite añadir componentes y arrastrarlos. Los cables se dibujan entre terminales identificados.
- **Código y demostración:** editor de texto con numeración de líneas y ejemplo Arduino Blink. `delay(n)` controla el ritmo visual. `client/src/lib/circuit-indicators.ts` busca LEDs en la red de cables conectada al pin D13 para limitar qué LEDs se iluminan. Es un indicador topológico del dibujo, no una simulación eléctrica ni ejecución del sketch.
- **Persistencia de primera etapa:** borrador y biblioteca de proyectos del navegador mediante `localStorage`; carga e importación pasan por validación Zod con límites y referencias de terminales. Los proyectos no se sincronizan entre dispositivos.
- **Servidor/base de datos:** los recursos de servidor y base de datos existentes permanecen para evolución futura; la experiencia educativa actual guarda proyectos en el navegador y no depende de autenticación ni de la base compartida.
- **Dependencias:** reutilizar las ya instaladas, incluida `lucide-react`; no incorporar un editor, simulador o servicio externo en esta etapa.
- **Desarrollo y validación:** validar con TypeScript, Vitest y build de Vite. Las pruebas del cliente para modelo, historial, plantillas y conectividad visual viven junto a sus módulos en `client/src/lib/`.

## Límites y evolución

Esta fase implementa una demostración interactiva de circuito simple. No incluye compilación AVR/ESP32, simulación fiel de periféricos, validación eléctrica, conexión a Wi-Fi/MQTT, GDB, lógica de señales, chips personalizados, coedición ni un catálogo extenso. Estos elementos requieren decisiones e implementación separadas y no se anunciarán como disponibles hasta que existan.
