import type { LabProject, Part, Wire } from "./project-model";

export const STARTER_TEMPLATES = [
  { id: "blink", title: "LED parpadeante", description: "LED y resistencia conectados a D13 y GND." },
  { id: "button-led", title: "Pulsador + LED", description: "Practica una entrada digital con un LED de salida." },
  { id: "blank", title: "Circuito vacío", description: "Empieza desde cero y coloca tus componentes." },
] as const;

export type StarterTemplateId = (typeof STARTER_TEMPLATES)[number]["id"];
type TemplateProject = Omit<LabProject, "id">;

const blinkCode = `// DC-LAB · Blink
// La demostración interpreta delay() para mostrar el ritmo del LED.

const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("DC-LAB listo");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(1000);
  digitalWrite(LED_PIN, LOW);
  delay(1000);
}`;

const buttonLedCode = `// Plantilla visual · Pulsador + LED
// La demostración de DC-LAB no ejecuta digitalRead() ni firmware.

const int LED_PIN = 13;
const int BUTTON_PIN = 2;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  digitalWrite(LED_PIN, digitalRead(BUTTON_PIN) == LOW ? HIGH : LOW);
  delay(50);
}`;

const templates: Record<StarterTemplateId, TemplateProject> = {
  blink: {
    title: "LED parpadeante",
    board: "Arduino Uno R3",
    code: blinkCode,
    parts: [
      { id: "template-led", kind: "led", x: 735, y: 250, label: "LED rojo", value: "5 mm" },
      { id: "template-resistor", kind: "resistor", x: 735, y: 390, label: "Resistencia", value: "220 Ω" },
    ],
    wires: [
      { id: "template-wire-a", from: "board:D13", to: "template-led:p0" },
      { id: "template-wire-b", from: "template-led:p1", to: "template-resistor:p0" },
      { id: "template-wire-c", from: "template-resistor:p1", to: "board:GND" },
    ],
  },
  "button-led": {
    title: "Pulsador + LED",
    board: "Arduino Uno R3",
    code: buttonLedCode,
    parts: [
      { id: "template-led", kind: "led", x: 735, y: 250, label: "LED rojo", value: "5 mm" },
      { id: "template-resistor", kind: "resistor", x: 735, y: 390, label: "Resistencia", value: "220 Ω" },
      { id: "template-button", kind: "button", x: 205, y: 390, label: "Pulsador", value: "Táctil" },
    ],
    wires: [
      { id: "template-wire-a", from: "board:D13", to: "template-led:p0" },
      { id: "template-wire-b", from: "template-led:p1", to: "template-resistor:p0" },
      { id: "template-wire-c", from: "template-resistor:p1", to: "board:GND" },
      { id: "template-wire-d", from: "board:D2", to: "template-button:p0" },
      { id: "template-wire-e", from: "template-button:p1", to: "board:GND" },
    ],
  },
  blank: {
    title: "Circuito sin título",
    board: "Arduino Uno R3",
    code: "// Escribe aquí tu sketch de Arduino.\n// La demostración visual de DC-LAB solo lee delay().",
    parts: [],
    wires: [],
  },
};

function newId(prefix: string) {
  const suffix = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${suffix}`;
}

export function createStarterProject(templateId: StarterTemplateId, idFactory: (prefix: string) => string = newId): LabProject {
  const template = templates[templateId];
  if (!template) throw new Error(`Plantilla desconocida: ${String(templateId)}`);

  const partIds = new Map<string, string>();
  const parts: Part[] = template.parts.map((part) => {
    const id = idFactory(part.kind);
    partIds.set(part.id, id);
    return { ...part, id };
  });
  const remapEndpoint = (endpoint: string) => {
    if (endpoint.startsWith("board:")) return endpoint;
    const separator = endpoint.lastIndexOf(":");
    if (separator < 1) return endpoint;
    const nextPartId = partIds.get(endpoint.slice(0, separator));
    return nextPartId ? `${nextPartId}${endpoint.slice(separator)}` : endpoint;
  };
  const wires: Wire[] = template.wires.map((wire) => ({
    ...wire,
    id: idFactory("wire"),
    from: remapEndpoint(wire.from),
    to: remapEndpoint(wire.to),
  }));

  return { ...template, id: idFactory("project"), parts, wires };
}
