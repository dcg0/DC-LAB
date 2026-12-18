import { describe, expect, it } from "vitest";
import { createProjectHistoryState, MAX_HISTORY_STEPS, projectHistoryReducer } from "./project-history";
import type { LabProject } from "./project-model";

function project(title: string): LabProject {
  return { id: "project-test", title, board: "Arduino Uno R3", code: "", parts: [], wires: [] };
}

describe("project history", () => {
  it("undoes and redoes committed changes", () => {
    const original = project("Original");
    const edited = project("Editado");
    let state = createProjectHistoryState(original);

    state = projectHistoryReducer(state, { type: "commit", project: edited });
    expect(state.present).toBe(edited);
    expect(state.past).toHaveLength(1);

    state = projectHistoryReducer(state, { type: "undo" });
    expect(state.present).toBe(original);
    expect(state.future).toEqual([edited]);

    state = projectHistoryReducer(state, { type: "redo" });
    expect(state.present).toBe(edited);
    expect(state.past).toEqual([original]);
  });

  it("records a whole drag as one step and ignores a drag with no movement", () => {
    const original = project("Antes");
    const moved = { ...original, parts: [{ id: "led-1", kind: "led" as const, x: 10, y: 20, label: "LED", value: "5 mm" }] };
    let state = createProjectHistoryState(original);

    state = projectHistoryReducer(state, { type: "replace", project: moved });
    state = projectHistoryReducer(state, { type: "finish-transaction", before: original });
    expect(state.past).toEqual([original]);
    expect(projectHistoryReducer(state, { type: "undo" }).present).toBe(original);

    const unchanged = projectHistoryReducer(state, { type: "finish-transaction", before: moved });
    expect(unchanged).toBe(state);
  });

  it("clears redo after a new edit and caps retained steps", () => {
    const initial = project("0");
    let state = createProjectHistoryState(initial);
    state = projectHistoryReducer(state, { type: "commit", project: project("1") });
    state = projectHistoryReducer(state, { type: "undo" });
    state = projectHistoryReducer(state, { type: "commit", project: project("new branch") });
    expect(state.future).toHaveLength(0);

    for (let index = 0; index < MAX_HISTORY_STEPS + 5; index += 1) {
      state = projectHistoryReducer(state, { type: "commit", project: project(`step ${index}`) });
    }
    expect(state.past).toHaveLength(MAX_HISTORY_STEPS);
  });

  it("resets history when a different project is opened", () => {
    const state = projectHistoryReducer(
      projectHistoryReducer(createProjectHistoryState(project("Original")), { type: "commit", project: project("Editado") }),
      { type: "reset", project: project("Importado") },
    );
    expect(state.present.title).toBe("Importado");
    expect(state.past).toEqual([]);
    expect(state.future).toEqual([]);
  });
});
