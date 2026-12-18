import { z } from "zod";

export const PART_KINDS = ["led", "resistor", "button", "dht22", "buzzer"] as const;
export type PartKind = (typeof PART_KINDS)[number];

const ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const partSchema = z.object({
  id: z.string().regex(ID_PATTERN),
  kind: z.enum(PART_KINDS),
  x: z.number().finite().min(0).max(1000),
  y: z.number().finite().min(0).max(650),
  label: z.string().min(1).max(100),
  value: z.string().max(80),
}).strict();

const wireSchema = z.object({
  id: z.string().regex(ID_PATTERN),
  from: z.string().min(1).max(120),
  to: z.string().min(1).max(120),
}).strict();

const BOARD_PINS = new Set([
  "5V", "3V3", "RESET", "A0", "A1", "A2", "A3", "A4", "A5", "GND",
  "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13",
]);

const projectSchema = z.object({
  id: z.string().regex(ID_PATTERN).optional(),
  title: z.string().max(120),
  board: z.string().min(1).max(80).default("Arduino Uno R3"),
  code: z.string().max(100_000),
  parts: z.array(partSchema).max(300),
  wires: z.array(wireSchema).max(600),
  savedAt: z.string().max(40).optional(),
}).strict().superRefine((project, context) => {
  const partIds = new Set<string>();
  project.parts.forEach((part, index) => {
    if (partIds.has(part.id)) {
      context.addIssue({ code: "custom", path: ["parts", index, "id"], message: "El ID del componente está repetido." });
    }
    partIds.add(part.id);
  });

  const wireIds = new Set<string>();
  const connections = new Set<string>();
  project.wires.forEach((wire, index) => {
    if (wireIds.has(wire.id)) {
      context.addIssue({ code: "custom", path: ["wires", index, "id"], message: "El ID del cable está repetido." });
    }
    wireIds.add(wire.id);

    if (wire.from === wire.to) {
      context.addIssue({ code: "custom", path: ["wires", index], message: "Un cable necesita dos terminales distintos." });
    }
    if (!isKnownEndpoint(wire.from, partIds) || !isKnownEndpoint(wire.to, partIds)) {
      context.addIssue({ code: "custom", path: ["wires", index], message: "El cable referencia un terminal inexistente." });
    }

    const connectionKey = JSON.stringify([wire.from, wire.to].sort());
    if (connections.has(connectionKey)) {
      context.addIssue({ code: "custom", path: ["wires", index], message: "La conexión está duplicada." });
    }
    connections.add(connectionKey);
  });

  if (project.savedAt && Number.isNaN(Date.parse(project.savedAt))) {
    context.addIssue({ code: "custom", path: ["savedAt"], message: "La fecha de guardado no es válida." });
  }
});

function isKnownEndpoint(endpoint: string, partIds: Set<string>) {
  if (endpoint.startsWith("board:")) return BOARD_PINS.has(endpoint.slice("board:".length));
  const separator = endpoint.lastIndexOf(":");
  if (separator <= 0) return false;
  const partId = endpoint.slice(0, separator);
  const pin = endpoint.slice(separator + 1);
  return partIds.has(partId) && (pin === "p0" || pin === "p1");
}

const envelopeSchema = z.object({
  format: z.literal("dclab-project"),
  version: z.literal(1),
  project: z.unknown(),
}).strict();

export type Part = z.infer<typeof partSchema>;
export type Wire = z.infer<typeof wireSchema>;
type ParsedProject = z.infer<typeof projectSchema>;
export type LabProject = Omit<ParsedProject, "id"> & { id: string };

export const MAX_PROJECT_FILE_BYTES = 1_000_000;

function newProjectId() {
  const suffix = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `project-${suffix}`;
}

export function decodeProject(value: unknown): LabProject | null {
  const parsed = projectSchema.safeParse(value);
  if (!parsed.success) return null;
  return { ...parsed.data, id: parsed.data.id ?? newProjectId() };
}

export function parseProjectJson(text: string): LabProject {
  if (new TextEncoder().encode(text).byteLength > MAX_PROJECT_FILE_BYTES) {
    throw new Error("El archivo supera el límite de 1 MB.");
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error("El archivo no contiene JSON válido.");
  }

  if (decoded && typeof decoded === "object" && ("format" in decoded || "version" in decoded)) {
    const envelope = envelopeSchema.safeParse(decoded);
    if (!envelope.success) throw new Error("La versión o el formato del proyecto no son compatibles.");
    decoded = envelope.data.project;
  }

  const project = decodeProject(decoded);
  if (!project) throw new Error("La estructura del proyecto no es válida.");
  return project;
}
