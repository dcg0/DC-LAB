import { decodeProject, type LabProject } from "./project-model";

export const DRAFT_STORAGE_KEY = "dclab:draft:v1";
export const PROJECTS_STORAGE_KEY = "dclab:projects:v1";

export function loadDraftProject(fallback: () => LabProject): LabProject {
  if (typeof window === "undefined") return fallback();
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return fallback();
    return decodeProject(JSON.parse(raw)) ?? fallback();
  } catch {
    return fallback();
  }
}

export function loadSavedProjects(): LabProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(decodeProject).filter((project): project is LabProject => project !== null);
  } catch {
    return [];
  }
}

export function writeDraftProject(project: LabProject): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}

export function writeSavedProjects(projects: LabProject[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch {
    return false;
  }
}

export function writeProjectSnapshot(project: LabProject, projects: LabProject[]): boolean {
  if (typeof window === "undefined") return false;
  let previousDraft: string | null | undefined;
  let previousProjects: string | null | undefined;
  try {
    previousDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    previousProjects = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(project));
    return true;
  } catch {
    try {
      if (previousDraft === null) window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      else if (previousDraft !== undefined) window.localStorage.setItem(DRAFT_STORAGE_KEY, previousDraft);
      if (previousProjects === null) window.localStorage.removeItem(PROJECTS_STORAGE_KEY);
      else if (previousProjects !== undefined) window.localStorage.setItem(PROJECTS_STORAGE_KEY, previousProjects);
    } catch { /* el almacenamiento podría no permitir restaurar la copia previa */ }
    return false;
  }
}
