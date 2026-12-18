import { describe, expect, it } from "vitest";
import { decodeProject } from "./project-model";
import { createStarterProject, STARTER_TEMPLATES } from "./starter-templates";

function sequenceIdFactory() {
  let value = 0;
  return (prefix: string) => `${prefix}-test-${++value}`;
}

describe("starter templates", () => {
  it("creates valid, independently identified projects for every template", () => {
    for (const template of STARTER_TEMPLATES) {
      const idFactory = sequenceIdFactory();
      const first = createStarterProject(template.id, idFactory);
      const second = createStarterProject(template.id, idFactory);

      expect(first.title).toBe(template.id === "blank" ? "Circuito sin título" : template.title);
      expect(decodeProject(first)).toMatchObject({ title: first.title });
      expect(new Set(first.parts.map((part) => part.id)).size).toBe(first.parts.length);
      expect(new Set(first.wires.map((wire) => wire.id)).size).toBe(first.wires.length);
      expect(first.id).not.toBe(second.id);
      expect(second.parts.some((part) => first.parts.some((firstPart) => firstPart.id === part.id))).toBe(false);
    }
  });

  it("remaps every component connection when making the button-and-LED template", () => {
    const project = createStarterProject("button-led", sequenceIdFactory());
    const partIds = new Set(project.parts.map((part) => part.id));

    for (const wire of project.wires) {
      for (const endpoint of [wire.from, wire.to]) {
        if (!endpoint.startsWith("board:")) {
          expect(partIds.has(endpoint.slice(0, endpoint.lastIndexOf(":")))).toBe(true);
        }
      }
    }
    expect(project.parts.map((part) => part.kind)).toEqual(["led", "resistor", "button"]);
    expect(project.wires).toHaveLength(5);
  });
});
