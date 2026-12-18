import type { LabProject } from "./project-model";

/**
 * Returns LEDs in the same connected component as an Arduino pin. This is a
 * graph-level visual cue only; it does not validate voltage, polarity, or current.
 */
export function findLedIdsConnectedToPin(project: LabProject, pinName = "D13"): string[] {
  const graph = new Map<string, Set<string>>();
  const connect = (from: string, to: string) => {
    if (!graph.has(from)) graph.set(from, new Set());
    if (!graph.has(to)) graph.set(to, new Set());
    graph.get(from)!.add(to);
    graph.get(to)!.add(from);
  };

  for (const wire of project.wires) connect(wire.from, wire.to);
  for (const part of project.parts) connect(`${part.id}:p0`, `${part.id}:p1`);

  const visited = new Set<string>();
  const queue = [`board:${pinName}`];
  while (queue.length > 0) {
    const endpoint = queue.shift()!;
    if (visited.has(endpoint)) continue;
    visited.add(endpoint);
    for (const neighbor of graph.get(endpoint) ?? []) {
      if (!visited.has(neighbor)) queue.push(neighbor);
    }
  }

  return project.parts
    .filter((part) => part.kind === "led" && (visited.has(`${part.id}:p0`) || visited.has(`${part.id}:p1`)))
    .map((part) => part.id);
}
