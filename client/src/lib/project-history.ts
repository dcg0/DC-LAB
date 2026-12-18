import type { LabProject } from "./project-model";

export const MAX_HISTORY_STEPS = 50;

export type ProjectHistoryState = {
  past: LabProject[];
  present: LabProject;
  future: LabProject[];
};

export type ProjectHistoryAction =
  | { type: "commit"; project: LabProject }
  | { type: "replace"; project: LabProject }
  | { type: "finish-transaction"; before: LabProject }
  | { type: "reset"; project: LabProject }
  | { type: "undo" }
  | { type: "redo" };

export function createProjectHistoryState(project: LabProject): ProjectHistoryState {
  return { past: [], present: project, future: [] };
}

function pushPast(past: LabProject[], project: LabProject) {
  return [...past, project].slice(-MAX_HISTORY_STEPS);
}

export function projectHistoryReducer(state: ProjectHistoryState, action: ProjectHistoryAction): ProjectHistoryState {
  switch (action.type) {
    case "commit":
      return { past: pushPast(state.past, state.present), present: action.project, future: [] };
    case "replace":
      return { ...state, present: action.project };
    case "finish-transaction":
      if (JSON.stringify(action.before) === JSON.stringify(state.present)) return state;
      return { past: pushPast(state.past, action.before), present: state.present, future: [] };
    case "reset":
      return createProjectHistoryState(action.project);
    case "undo": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future].slice(0, MAX_HISTORY_STEPS),
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        past: pushPast(state.past, state.present),
        present: next,
        future: state.future.slice(1),
      };
    }
  }
}
