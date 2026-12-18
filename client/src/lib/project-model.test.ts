import { describe, expect, it } from "vitest";
import { decodeProject, MAX_PROJECT_FILE_BYTES, parseProjectJson } from "./project-model";

const validProject = {
  id: "project-1",
  title: "Blink",
  board: "Arduino Uno R3",
  code: "void setup() {}",
  parts: [
    { id: "led-1", kind: "led", x: 700, y: 250, label: "LED rojo", value: "5 mm" },
    { id: "res-1", kind: "resistor", x: 700, y: 390, label: "Resistencia", value: "220 Ω" },
  ],
  wires: [
    { id: "wire-1", from: "board:D13", to: "led-1:p0" },
    { id: "wire-2", from: "led-1:p1", to: "res-1:p0" },
    { id: "wire-3", from: "res-1:p1", to: "board:GND" },
  ],
};

describe("project model", () => {
  it("accepts a valid circuit and preserves its parts and wires", () => {
    expect(decodeProject(validProject)).toMatchObject({ title: "Blink", parts: validProject.parts, wires: validProject.wires });
  });

  it("rejects malformed component values and out-of-range coordinates", () => {
    expect(decodeProject({ ...validProject, parts: [{ ...validProject.parts[0], kind: "motor" }] })).toBeNull();
    expect(decodeProject({ ...validProject, parts: [{ ...validProject.parts[0], x: Number.NaN }] })).toBeNull();
  });

  it("rejects duplicate IDs and wires that point to missing terminals", () => {
    expect(decodeProject({ ...validProject, parts: [validProject.parts[0], { ...validProject.parts[1], id: "led-1" }] })).toBeNull();
    expect(decodeProject({ ...validProject, wires: [{ id: "wire-1", from: "board:D13", to: "ghost:p0" }] })).toBeNull();
  });

  it("imports the versioned DC-LAB envelope", () => {
    const imported = parseProjectJson(JSON.stringify({ format: "dclab-project", version: 1, project: validProject }));
    expect(imported).toMatchObject({ id: "project-1", title: "Blink" });
  });

  it("accepts a legacy raw project without an id and assigns one", () => {
    const { id: _id, ...legacyProject } = validProject;
    expect(parseProjectJson(JSON.stringify(legacyProject)).id).toMatch(/^project-/);
  });

  it("rejects unsupported envelopes, invalid JSON and oversized files", () => {
    expect(() => parseProjectJson("{" )).toThrow("JSON válido");
    expect(() => parseProjectJson(JSON.stringify({ format: "dclab-project", version: 2, project: validProject }))).toThrow("no son compatibles");
    expect(() => parseProjectJson(" ".repeat(MAX_PROJECT_FILE_BYTES + 1))).toThrow("1 MB");
  });
});
