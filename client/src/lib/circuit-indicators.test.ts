import { describe, expect, it } from "vitest";
import type { LabProject } from "./project-model";
import { findLedIdsConnectedToPin } from "./circuit-indicators";

const project: LabProject = {
  id: "project-1",
  title: "Circuito de prueba",
  board: "Arduino Uno R3",
  code: "",
  parts: [
    { id: "led-1", kind: "led", x: 700, y: 250, label: "LED enlazado", value: "5 mm" },
    { id: "res-1", kind: "resistor", x: 700, y: 390, label: "Resistencia", value: "220 Ω" },
    { id: "led-2", kind: "led", x: 200, y: 250, label: "LED aislado", value: "5 mm" },
  ],
  wires: [
    { id: "wire-1", from: "board:D13", to: "led-1:p0" },
    { id: "wire-2", from: "led-1:p1", to: "res-1:p0" },
    { id: "wire-3", from: "res-1:p1", to: "board:GND" },
    { id: "wire-4", from: "board:D12", to: "led-2:p0" },
  ],
};

describe("circuit LED indicators", () => {
  it("finds LEDs in the selected pin's connected network through other components", () => {
    expect(findLedIdsConnectedToPin(project, "D13")).toEqual(["led-1"]);
    expect(findLedIdsConnectedToPin(project, "D12")).toEqual(["led-2"]);
  });

  it("returns no LEDs when the selected pin has no connected network", () => {
    expect(findLedIdsConnectedToPin(project, "D11")).toEqual([]);
  });
});
