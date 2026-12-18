import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ChangeEvent, type KeyboardEvent } from "react";
import {
  Activity, ArrowDownToLine, BookOpen, Cable, Check, ChevronDown, CircleHelp,
  Code2, Cpu, Download, FilePlus2, FolderOpen, Grid2X2, Lightbulb, MoreHorizontal,
  Pause, Play, Plus, Radio, Redo2, RotateCcw, Save, Search, Settings2, TerminalSquare,
  Trash2, Undo2, Upload, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { MAX_PROJECT_FILE_BYTES, parseProjectJson, type LabProject, type Part, type PartKind, type Wire } from "../lib/project-model";
import { loadDraftProject, loadSavedProjects, writeDraftProject, writeProjectSnapshot } from "../lib/project-storage";
import { findLedIdsConnectedToPin } from "../lib/circuit-indicators";
import { createProjectHistoryState, projectHistoryReducer, type ProjectHistoryAction } from "../lib/project-history";
import { createStarterProject, STARTER_TEMPLATES, type StarterTemplateId } from "../lib/starter-templates";

type LogEntry = { id: string; time: string; kind: "info" | "ok" | "warn"; text: string };
type Endpoint = { x: number; y: number; label: string };

const BOARD_PINS: Record<string, Endpoint> = {
  "5V": { x: 370, y: 218, label: "5V" },
  "3V3": { x: 370, y: 244, label: "3V3" },
  "RESET": { x: 370, y: 270, label: "RESET" },
  "A0": { x: 370, y: 296, label: "A0" },
  "A1": { x: 370, y: 322, label: "A1" },
  "A2": { x: 370, y: 348, label: "A2" },
  "A3": { x: 370, y: 374, label: "A3" },
  "A4": { x: 370, y: 400, label: "A4" },
  "A5": { x: 370, y: 426, label: "A5" },
  "GND": { x: 370, y: 452, label: "GND" },
  "D0": { x: 630, y: 218, label: "D0" },
  "D1": { x: 630, y: 244, label: "D1" },
  "D2": { x: 630, y: 270, label: "D2" },
  "D3": { x: 630, y: 296, label: "D3" },
  "D4": { x: 630, y: 322, label: "D4" },
  "D5": { x: 630, y: 348, label: "D5" },
  "D6": { x: 630, y: 374, label: "D6" },
  "D7": { x: 630, y: 400, label: "D7" },
  "D8": { x: 630, y: 426, label: "D8" },
  "D9": { x: 630, y: 452, label: "D9" },
  "D10": { x: 630, y: 478, label: "D10" },
  "D11": { x: 630, y: 504, label: "D11" },
  "D12": { x: 630, y: 530, label: "D12" },
  "D13": { x: 630, y: 556, label: "D13" },
};
const PART_META: Record<PartKind, { name: string; value: string; description: string }> = {
  led: { name: "LED rojo", value: "5 mm", description: "Indicador de luz" },
  resistor: { name: "Resistencia", value: "220 Ω", description: "Limitador de corriente" },
  button: { name: "Pulsador", value: "Táctil", description: "Entrada digital" },
  dht22: { name: "Sensor DHT22", value: "Temp / HR", description: "Sensor ambiental" },
  buzzer: { name: "Zumbador", value: "5 V", description: "Salida de sonido" },
};

function makeId(prefix = "p") {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}
function defaultProject(): LabProject {
  return createStarterProject("blink");
}
function shortTime(date = new Date()) {
  return new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(date);
}
function partPinOffset(kind: PartKind) {
  if (kind === "resistor") return 63;
  if (kind === "button") return 42;
  if (kind === "dht22") return 42;
  if (kind === "buzzer") return 42;
  return 45;
}
function endpointPosition(key: string, parts: Part[]): Endpoint | undefined {
  if (key.startsWith("board:")) return BOARD_PINS[key.slice(6)];
  const [id, pin] = key.split(":");
  const part = parts.find((candidate) => candidate.id === id);
  if (!part) return undefined;
  const offset = partPinOffset(part.kind);
  return { x: part.x + (pin === "p0" ? -offset : offset), y: part.y, label: pin === "p0" ? "A" : "K" };
}

export default function Home() {
  const [history, setHistory] = useState(() => createProjectHistoryState(loadDraftProject(defaultProject)));
  const historyRef = useRef(history);
  const projectRef = useRef(history.present);
  const project = history.present;
  const [saveStatus, setSaveStatus] = useState<"saving" | "saved" | "error">("saving");
  const [logs, setLogs] = useState<LogEntry[]>([
    { id: "intro-1", time: shortTime(), kind: "info", text: "DC-LAB listo. Los proyectos se guardan en este navegador." },
    { id: "intro-2", time: shortTime(), kind: "ok", text: "Circuito de ejemplo cargado · Arduino Uno R3" },
  ]);
  const [isRunning, setIsRunning] = useState(false);
  const [ledOn, setLedOn] = useState(false);
  const [showConsole, setShowConsole] = useState(true);
  const [wiringMode, setWiringMode] = useState(false);
  const [wireStart, setWireStart] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [activeView, setActiveView] = useState<"circuit" | "code" | "parts">("circuit");
  const [query, setQuery] = useState("");
  const [showProjects, setShowProjects] = useState(false);
  const [savedProjects, setSavedProjects] = useState<LabProject[]>(loadSavedProjects);
  const [toast, setToast] = useState("");
  const [dragging, setDragging] = useState<{ id: string; offsetX: number; offsetY: number; before: LabProject } | null>(null);
  const [simulationDelay, setSimulationDelay] = useState(1000);
  const svgRef = useRef<SVGSVGElement>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const announce = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2500);
  }, []);
  const appendLog = useCallback((text: string, kind: LogEntry["kind"] = "info") => {
    setLogs((current) => [...current.slice(-69), { id: makeId("log"), time: shortTime(), kind, text }]);
  }, []);
  const dispatchProjectHistory = (action: ProjectHistoryAction) => {
    const next = projectHistoryReducer(historyRef.current, action);
    historyRef.current = next;
    projectRef.current = next.present;
    setHistory(next);
  };
  const commitProject = (update: LabProject | ((current: LabProject) => LabProject)) => {
    const next = typeof update === "function" ? update(projectRef.current) : update;
    dispatchProjectHistory({ type: "commit", project: next });
  };
  const replaceProject = (update: LabProject | ((current: LabProject) => LabProject)) => {
    const next = typeof update === "function" ? update(projectRef.current) : update;
    dispatchProjectHistory({ type: "replace", project: next });
  };
  const resetProjectHistory = (next: LabProject) => dispatchProjectHistory({ type: "reset", project: next });
  const updateProject = (patch: Partial<LabProject>) => commitProject((current) => ({ ...current, ...patch }));
  const undoProject = () => dispatchProjectHistory({ type: "undo" });
  const redoProject = () => dispatchProjectHistory({ type: "redo" });

  useEffect(() => {
    setSaveStatus("saving");
    setSaveStatus(writeDraftProject(project) ? "saved" : "error");
  }, [project]);
  useEffect(() => {
    consoleRef.current?.scrollTo({ top: consoleRef.current.scrollHeight, behavior: "smooth" });
  }, [logs]);
  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);
  useEffect(() => {
    if (!showProjects) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') ?? []);
    focusable()[0]?.focus();
    const onDialogKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setShowProjects(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", onDialogKeyDown);
      previouslyFocused?.focus();
    };
  }, [showProjects]);
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setLedOn((previous) => {
        const next = !previous;
        appendLog(`D13 → ${next ? "HIGH · LED encendido" : "LOW · LED apagado"}`, "ok");
        return next;
      });
    }, simulationDelay);
    return () => window.clearInterval(timer);
  }, [isRunning, simulationDelay, appendLog]);

  const filteredParts = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es");
    return (Object.keys(PART_META) as PartKind[]).filter((kind) => `${PART_META[kind].name} ${PART_META[kind].description}`.toLocaleLowerCase("es").includes(normalized));
  }, [query]);
  const selectedPart = project.parts.find((part) => part.id === selected);
  const connectedLedIds = useMemo(() => new Set(findLedIdsConnectedToPin(project, "D13")), [project]);
  const addPart = (kind: PartKind) => {
    const meta = PART_META[kind];
    const count = projectRef.current.parts.length;
    const next: Part = { id: makeId(kind), kind, x: 740 + (count % 2) * 95, y: 185 + (count % 5) * 72, label: meta.name, value: meta.value };
    commitProject((current) => ({ ...current, parts: [...current.parts, next] }));
    setSelected(next.id);
    appendLog(`${meta.name} añadido al circuito`);
    setActiveView("circuit");
  };
  const removeSelected = () => {
    if (!selected) return;
    if (selected.startsWith("wire-")) {
      commitProject((current) => ({ ...current, wires: current.wires.filter((wire) => wire.id !== selected) }));
      appendLog("Conexión eliminada", "warn");
    } else {
      const part = projectRef.current.parts.find((item) => item.id === selected);
      commitProject((current) => ({ ...current, parts: current.parts.filter((item) => item.id !== selected), wires: current.wires.filter((wire) => !wire.from.startsWith(`${selected}:`) && !wire.to.startsWith(`${selected}:`)) }));
      if (part) appendLog(`${part.label} eliminado del circuito`, "warn");
    }
    setSelected(null);
  };

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 500, y: 325 };
    const matrix = svg.getScreenCTM();
    if (!matrix) return { x: 500, y: 325 };
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const local = point.matrixTransform(matrix.inverse());
    return { x: (local.x - 500) / zoom + 500, y: (local.y - 325) / zoom + 325 };
  };
  const startDrag = (id: string, event: PointerEvent<SVGGElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const before = projectRef.current;
    const part = before.parts.find((candidate) => candidate.id === id);
    const point = getCanvasPoint(event.clientX, event.clientY);
    setDragging({ id, offsetX: (part?.x ?? point.x) - point.x, offsetY: (part?.y ?? point.y) - point.y, before });
    setSelected(id);
    (event.currentTarget.ownerSVGElement as SVGSVGElement | null)?.setPointerCapture?.(event.pointerId);
  };
  const onCanvasMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const point = getCanvasPoint(event.clientX, event.clientY);
    const current = projectRef.current;
    const start = current.parts.find((part) => part.id === dragging.id);
    if (!start) return;
    replaceProject({ ...current, parts: current.parts.map((part) => part.id === dragging.id ? { ...part, x: Math.max(115, Math.min(930, point.x + dragging.offsetX)), y: Math.max(105, Math.min(600, point.y + dragging.offsetY)) } : part) });
  };
  const finishDrag = () => {
    if (dragging) dispatchProjectHistory({ type: "finish-transaction", before: dragging.before });
    setDragging(null);
  };
  const onNodeClick = (key: string) => {
    if (!wiringMode) {
      setSelected(key);
      return;
    }
    if (!wireStart) {
      setWireStart(key);
      appendLog(`Terminal ${key.replace("board:", "")} seleccionado. Elige el segundo punto.`);
      return;
    }
    if (wireStart === key) {
      setWireStart(null);
      return;
    }
    const duplicate = projectRef.current.wires.some((wire) => (wire.from === wireStart && wire.to === key) || (wire.from === key && wire.to === wireStart));
    if (duplicate) {
      announce("Esa conexión ya existe");
      setWireStart(null);
      setWiringMode(false);
      return;
    }
    const wire = { id: makeId("wire"), from: wireStart, to: key };
    commitProject((current) => ({ ...current, wires: [...current.wires, wire] }));
    appendLog(`Conexión añadida · ${wireStart.replace("board:", "")} ↔ ${key.replace("board:", "")}`, "ok");
    setWireStart(null);
    setWiringMode(false);
    setSelected(wire.id);
  };
  const toggleWiring = () => {
    setWireStart(null);
    setWiringMode((current) => !current);
    setSelected(null);
    announce(wiringMode ? "Modo de cableado desactivado" : "Selecciona dos terminales para conectarlos");
  };

  const runSimulation = () => {
    if (isRunning) return;
    const parsedDelay = Number(project.code.match(/delay\s*\(\s*(\d+)\s*\)/i)?.[1] || 1000);
    const safeDelay = Math.max(250, Math.min(5000, parsedDelay));
    setSimulationDelay(safeDelay);
    setLedOn(false);
    setIsRunning(true);
    appendLog("Simulación demostrativa iniciada · no ejecuta firmware", "ok");
    appendLog(`Ritmo de demostración: ${safeDelay} ms por cambio`);
    if (connectedLedIds.size === 0) appendLog("No hay LED enlazado a D13; solo cambiará el indicador de la placa.", "warn");
    else appendLog(`${connectedLedIds.size} LED(s) enlazado(s) a D13 cambiarán visualmente.`);
  };
  const pauseSimulation = () => {
    setIsRunning(false);
    appendLog("Simulación pausada");
  };
  const resetSimulation = () => {
    setIsRunning(false);
    setLedOn(false);
    appendLog("Simulación reiniciada · circuito conservado", "warn");
  };
  const saveProject = () => {
    const now = new Date().toISOString();
    const current = projectRef.current;
    const snapshot = { ...current, title: current.title.trim() || "Circuito sin título", savedAt: now };
    const next = [snapshot, ...savedProjects.filter((saved) => saved.id !== snapshot.id)] as LabProject[];
    if (writeProjectSnapshot(snapshot, next)) {
      setSavedProjects(next);
      replaceProject(snapshot);
      setSaveStatus("saved");
      appendLog("Proyecto guardado en este navegador", "ok");
      announce("Proyecto guardado localmente");
    } else {
      setSaveStatus("error");
      announce("No hay espacio disponible en el almacenamiento del navegador");
    }
  };
  const openProject = (saved: LabProject) => {
    resetProjectHistory({ ...saved, id: saved.id || makeId("project") });
    setIsRunning(false);
    setLedOn(false);
    setShowProjects(false);
    setSelected(null);
    appendLog(`Proyecto abierto · ${saved.title}`, "ok");
    announce(`Abierto: ${saved.title}`);
  };
  const startNewProject = () => {
    resetProjectHistory(defaultProject());
    setIsRunning(false);
    setLedOn(false);
    setSelected(null);
    setShowProjects(false);
    setLogs([{ id: makeId("log"), time: shortTime(), kind: "ok", text: "Nuevo circuito listo · Arduino Uno R3" }]);
    announce("Nuevo circuito creado");
  };
  const startFromTemplate = (templateId: StarterTemplateId) => {
    const next = createStarterProject(templateId);
    resetProjectHistory(next);
    setIsRunning(false);
    setLedOn(false);
    setSelected(null);
    setShowProjects(false);
    setLogs([{ id: makeId("log"), time: shortTime(), kind: "ok", text: `Plantilla cargada · ${next.title}` }]);
    announce(`Plantilla cargada: ${next.title}`);
  };
  const exportProject = () => {
    const blob = new Blob([JSON.stringify({ format: "dclab-project", version: 1, project }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "circuito"}.dclab.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    announce("Archivo de proyecto exportado");
  };
  const importProject = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_PROJECT_FILE_BYTES) throw new Error("El archivo supera 1 MB");
      const candidate = parseProjectJson(await file.text());
      resetProjectHistory(candidate);
      setSelected(null);
      appendLog(`Proyecto importado · ${candidate.title}`, "ok");
      announce("Proyecto importado correctamente");
    } catch (error) {
      announce(error instanceof Error ? error.message : "No se pudo abrir: revisa el archivo DC-LAB");
    } finally {
      event.target.value = "";
    }
  };
  const clearLogs = () => setLogs([]);
  const handleCodeKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const input = event.currentTarget;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      updateProject({ code: `${project.code.slice(0, start)}  ${project.code.slice(end)}` });
      requestAnimationFrame(() => { input.selectionStart = input.selectionEnd = start + 2; });
    }
  };

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const commandKey = event.metaKey || event.ctrlKey;
      if (commandKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redoProject();
        else undoProject();
        return;
      }
      if (commandKey && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redoProject();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveProject();
      }
      const target = event.target as HTMLElement | null;
      if ((event.key === "Delete" || event.key === "Backspace") && selected && target?.tagName !== "TEXTAREA" && target?.tagName !== "INPUT") removeSelected();
      if (event.key === "Escape") { setWiringMode(false); setWireStart(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const boardPin = (name: string, pin: Endpoint) => {
    const isRight = pin.x > 500;
    const isActive = wireStart === `board:${name}`;
    return (
      <g key={name} className={`pin-node ${isActive ? "pin-active" : ""}`} role="button" tabIndex={0} aria-label={`Terminal ${name}`} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onNodeClick(`board:${name}`); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onNodeClick(`board:${name}`); } }}>
        <circle cx={pin.x} cy={pin.y} r="9" className="pin-hit" />
        <circle cx={pin.x} cy={pin.y} r={isActive ? 6 : 4.5} className="pin-core" />
        <text x={pin.x + (isRight ? -15 : 15)} y={pin.y + 3} textAnchor={isRight ? "end" : "start"} className="pin-label">{name}</text>
      </g>
    );
  };
  const partNode = (part: Part, index: 0 | 1) => {
    const key = `${part.id}:p${index}`;
    const point = endpointPosition(key, project.parts)!;
    const isActive = wireStart === key;
    return (
      <g key={key} className={`pin-node component-pin ${isActive ? "pin-active" : ""}`} role="button" tabIndex={0} aria-label={`Terminal ${index === 0 ? "A" : "K"} de ${part.label}`} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onNodeClick(key); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onNodeClick(key); } }}>
        <circle cx={point.x} cy={point.y} r="10" className="pin-hit" />
        <circle cx={point.x} cy={point.y} r={isActive ? 6 : 4} className="pin-core" />
        <text x={point.x} y={point.y - 12} textAnchor="middle" className="pin-label">{part.kind === "led" ? (index === 0 ? "A" : "K") : String(index + 1)}</text>
      </g>
    );
  };
  const renderPart = (part: Part) => {
    const isSelected = selected === part.id;
    return (
      <g key={part.id} className={`placed-part ${isSelected ? "part-selected" : ""}`} onPointerDown={(event) => startDrag(part.id, event)} onClick={(event) => { event.stopPropagation(); setSelected(part.id); }}>
        {isSelected && <rect x={part.x - 64} y={part.y - 45} width="128" height="90" rx="13" className="part-selection" />}
        {part.kind === "led" && <>
          <path d={`M ${part.x - 47} ${part.y} H ${part.x - 17} M ${part.x + 17} ${part.y} H ${part.x + 47}`} className="part-lead" />
          <circle cx={part.x} cy={part.y} r="19" className={`led-glass ${ledOn && connectedLedIds.has(part.id) ? "led-glass-on" : ""}`} />
          <path d={`M ${part.x - 13} ${part.y + 7} Q ${part.x} ${part.y + 18} ${part.x + 13} ${part.y + 7}`} className="led-base" />
          <path d={`M ${part.x - 6} ${part.y - 24} l-6 -10 M ${part.x + 6} ${part.y - 24} l6 -10`} className={`led-ray ${ledOn && connectedLedIds.has(part.id) ? "led-ray-on" : ""}`} />
        </>}
        {part.kind === "resistor" && <>
          <path d={`M ${part.x - 65} ${part.y} H ${part.x - 31} M ${part.x + 31} ${part.y} H ${part.x + 65}`} className="part-lead" />
          <rect x={part.x - 31} y={part.y - 12} width="62" height="24" rx="9" className="resistor-body" />
          <path d={`M ${part.x - 17} ${part.y - 11} v22 M ${part.x - 6} ${part.y - 11} v22 M ${part.x + 7} ${part.y - 11} v22 M ${part.x + 18} ${part.y - 11} v22`} className="resistor-band" />
        </>}
        {part.kind === "button" && <>
          <path d={`M ${part.x - 43} ${part.y} H ${part.x - 22} M ${part.x + 22} ${part.y} H ${part.x + 43}`} className="part-lead" />
          <rect x={part.x - 22} y={part.y - 22} width="44" height="44" rx="8" className="button-body" />
          <circle cx={part.x} cy={part.y} r="8" className="button-cap" />
        </>}
        {part.kind === "dht22" && <>
          <path d={`M ${part.x - 42} ${part.y + 28} v18 M ${part.x - 14} ${part.y + 28} v18 M ${part.x + 14} ${part.y + 28} v18 M ${part.x + 42} ${part.y + 28} v18`} className="part-lead" />
          <rect x={part.x - 42} y={part.y - 30} width="84" height="58" rx="9" className="sensor-body" />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${part.x - 25 + i * 16} ${part.y - 17} v30`} className="sensor-slot" />)}
        </>}
        {part.kind === "buzzer" && <>
          <path d={`M ${part.x - 42} ${part.y} H ${part.x - 22} M ${part.x + 22} ${part.y} H ${part.x + 42}`} className="part-lead" />
          <circle cx={part.x} cy={part.y} r="22" className="buzzer-body" />
          <circle cx={part.x} cy={part.y} r="6" className="buzzer-hole" />
        </>}
        <text x={part.x} y={part.y + (part.kind === "dht22" ? 58 : 48)} textAnchor="middle" className="part-caption">{part.label}</text>
        <text x={part.x} y={part.y + (part.kind === "dht22" ? 72 : 62)} textAnchor="middle" className="part-value">{part.value}</text>
      </g>
    );
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M5 9h8v6h6V9h8M5 23h8v-6h6v6h8" /><circle cx="5" cy="9" r="2" /><circle cx="27" cy="9" r="2" /><circle cx="5" cy="23" r="2" /><circle cx="27" cy="23" r="2" /></svg></div>
          <span className="brand-name">DC<span>/</span>LAB</span>
          <span className="brand-divider" />
          <span className="brand-caption">BANCO DE PRUEBAS</span>
        </div>
        <div className="project-name-wrap">
          <input className="project-title-input" aria-label="Nombre del proyecto" value={project.title} onChange={(event) => updateProject({ title: event.target.value })} />
          <span className="local-save-status" role="status" aria-live="polite"><span className={`save-dot ${saveStatus === "error" ? "save-error" : ""}`} />{saveStatus === "saved" ? "Guardado local" : saveStatus === "saving" ? "Guardando…" : "No se pudo guardar"}</span>
        </div>
        <div className="top-actions">
          <button className="top-action secondary-action" onClick={() => setShowProjects(true)} title="Abrir proyectos"><FolderOpen size={16} /><span>Abrir</span></button>
          <button className="top-action save-action" onClick={saveProject} title="Guardar proyecto (Ctrl+S)"><Save size={16} /><span>Guardar</span></button>
          <button className="top-icon-action" onClick={exportProject} aria-label="Exportar proyecto" title="Exportar archivo"><Download size={17} /></button>
          <button className="top-icon-action" onClick={() => fileRef.current?.click()} aria-label="Importar proyecto" title="Importar archivo"><Upload size={17} /></button>
          <input ref={fileRef} type="file" accept=".json,.dclab.json,application/json" className="visually-hidden" onChange={importProject} />
        </div>
      </header>

      <div className="toolstrip">
        <div className="view-switcher" role="tablist" aria-label="Vistas del laboratorio">
          <button className={`view-tab ${activeView === "circuit" ? "active" : ""}`} role="tab" aria-selected={activeView === "circuit"} onClick={() => setActiveView("circuit")}><Grid2X2 size={15} /><span>Circuito</span></button>
          <button className={`view-tab ${activeView === "code" ? "active" : ""}`} role="tab" aria-selected={activeView === "code"} onClick={() => setActiveView("code")}><Code2 size={15} /><span>Código</span></button>
          <button className={`view-tab mobile-parts-tab ${activeView === "parts" ? "active" : ""}`} role="tab" aria-selected={activeView === "parts"} onClick={() => setActiveView("parts")}><Cpu size={15} /><span>Partes</span></button>
        </div>
        <div className="toolstrip-divider" />
        <button className="board-select" title="Placa ilustrativa de la demostración" onClick={() => announce("Esta etapa incluye una vista ilustrativa de Arduino Uno; otras placas se añadirán después.")}><span className="board-icon"><Cpu size={15} /></span><span>{project.board}</span><span className="board-demo-tag">DEMO</span><ChevronDown size={13} /></button>
        <div className="toolstrip-spacer" />
        <span className="tool-hint desktop-hint">{wiringMode ? "Elige dos terminales para dibujar un cable" : "Haz clic en un componente y arrástralo para moverlo"}</span>
        <button className="tool-button history-tool" onClick={undoProject} disabled={history.past.length === 0} aria-label="Deshacer" title="Deshacer (Ctrl/Cmd+Z)"><Undo2 size={15} /></button>
        <button className="tool-button history-tool" onClick={redoProject} disabled={history.future.length === 0} aria-label="Rehacer" title="Rehacer (Ctrl/Cmd+Shift+Z)"><Redo2 size={15} /></button>
        <button className={`tool-button ${wiringMode ? "tool-button-active" : ""}`} onClick={toggleWiring} title="Conectar dos terminales"><Cable size={15} /><span>{wiringMode ? "Conectando…" : "Conectar"}</span></button>
        <button className="tool-button delete-tool" onClick={removeSelected} disabled={!selected || selected.startsWith("board:")} title="Eliminar selección"><Trash2 size={15} /></button>
        <span className="toolstrip-divider small-divider" />
        <button className="tool-button zoom-control" onClick={() => setZoom((current) => Math.max(0.75, +(current - 0.1).toFixed(1)))} title="Alejar"><ZoomOut size={15} /></button>
        <span className="zoom-label">{Math.round(zoom * 100)}%</span>
        <button className="tool-button zoom-control" onClick={() => setZoom((current) => Math.min(1.3, +(current + 0.1).toFixed(1)))} title="Acercar"><ZoomIn size={15} /></button>
        <div className="run-controls">
          {isRunning ? <button className="run-button pause-button" onClick={pauseSimulation}><Pause size={15} fill="currentColor" /><span>Pausar</span></button> : <button className="run-button" onClick={runSimulation}><Play size={15} fill="currentColor" /><span>Ejecutar</span></button>}
          <button className="reset-button" onClick={resetSimulation} aria-label="Reiniciar simulación" title="Reiniciar"><RotateCcw size={15} /></button>
        </div>
      </div>

      <main className={`lab-body mobile-${activeView}`}>
        <aside className={`library-pane ${activeView === "parts" ? "mobile-active" : ""}`}>
          <div className="pane-heading">
            <div><span className="eyebrow">ARMADO</span><h2>Componentes</h2></div>
            <span className="part-count">{project.parts.length + 1}</span>
          </div>
          <label className="search-field"><Search size={15} /><input aria-label="Buscar componentes" placeholder="Buscar componentes…" value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>/</kbd></label>
          <div className="library-section-title"><span>BÁSICOS</span><span className="section-line" /></div>
          <div className="component-list">
            {filteredParts.map((kind) => {
              const meta = PART_META[kind];
              return <button key={kind} className="component-card" onClick={() => addPart(kind)}>
                <span className={`component-icon icon-${kind}`}>{kind === "led" ? <Lightbulb size={17} /> : kind === "resistor" ? <Activity size={18} /> : kind === "button" ? <CircleHelp size={17} /> : kind === "dht22" ? <Radio size={17} /> : <Radio size={17} />}</span>
                <span className="component-copy"><strong>{meta.name}</strong><small>{meta.description}</small></span>
                <span className="component-add"><Plus size={15} /></span>
              </button>;
            })}
            {filteredParts.length === 0 && <div className="empty-search">No encontramos “{query}”.</div>}
          </div>
          <div className="library-footer"><div className="footer-note-icon"><BookOpen size={15} /></div><div><strong>Consejo de montaje</strong><p>Une los terminales de la placa con un cable antes de ejecutar.</p></div></div>
          <div className="component-sim-note"><span className="note-dot" /> Componentes gráficos de demostración</div>
          <button className="mobile-close-pane" onClick={() => setActiveView("circuit")}><X size={16} /> Volver al circuito</button>
        </aside>

        <section className="work-column" aria-label="Área del circuito">
          <div className="canvas-panel">
            <div className="canvas-header">
              <div className="canvas-title-group"><span className="canvas-live-indicator" /><div><h1>Área de trabajo</h1><p>{wiringMode ? "Modo cableado · selecciona un terminal" : "Canvas interactivo · Arduino Uno R3"}</p></div></div>
              <div className="canvas-header-right"><span className="canvas-grid-tag"><Grid2X2 size={12} /> MALLA 20 PX</span><button className="subtle-icon-button" title="Ayuda de controles" onClick={() => announce("Arrastra para mover · Conectar crea un cable entre dos terminales") }><CircleHelp size={16} /></button></div>
            </div>
            <div className={`circuit-stage ${wiringMode ? "wiring-active" : ""}`}>
              <div className="stage-coordinate-label coord-top">DC-LAB / CIRCUITO 01</div>
              <div className="stage-coordinate-label coord-bottom">X 00 · Y 00 <span>•</span> ESCALA {Math.round(zoom * 100)}%</div>
              {wiringMode && <div className="wire-mode-banner"><Cable size={14} />{wireStart ? "Ahora elige el segundo terminal" : "Elige el primer terminal"}<button onClick={() => { setWiringMode(false); setWireStart(null); }} aria-label="Cancelar cableado"><X size={14} /></button></div>}
              {selectedPart && <div className="selected-chip"><span className={`mini-part-dot dot-${selectedPart.kind}`} />{selectedPart.label}<span>{selectedPart.value}</span><button onClick={removeSelected} title="Eliminar componente"><Trash2 size={13} /></button></div>}
              <svg ref={svgRef} className="circuit-svg" viewBox="0 0 1000 650" preserveAspectRatio="xMidYMid meet" aria-label="Canvas de circuito. Selecciona Conectar y después dos terminales para añadir un cable." onPointerMove={onCanvasMove} onPointerUp={finishDrag} onPointerCancel={finishDrag} onClick={() => { if (!wiringMode) setSelected(null); }}>
                <g transform={`translate(500 325) scale(${zoom}) translate(-500 -325)`}>
                  {project.wires.map((wire) => {
                    const start = endpointPosition(wire.from, project.parts);
                    const end = endpointPosition(wire.to, project.parts);
                    if (!start || !end) return null;
                    const bend = (start.x + end.x) / 2;
                    return <g key={wire.id} className={`wire-group ${selected === wire.id ? "wire-selected" : ""}`} onClick={(event) => { event.stopPropagation(); setSelected(wire.id); }}>
                      <path d={`M ${start.x} ${start.y} C ${bend} ${start.y}, ${bend} ${end.y}, ${end.x} ${end.y}`} className="wire-shadow" />
                      <path d={`M ${start.x} ${start.y} C ${bend} ${start.y}, ${bend} ${end.y}, ${end.x} ${end.y}`} className="wire-path" />
                      <circle cx={start.x} cy={start.y} r="3" className="wire-terminal" /><circle cx={end.x} cy={end.y} r="3" className="wire-terminal" />
                    </g>;
                  })}
                  <g className="arduino-board" aria-label="Arduino Uno R3 ilustrativo">
                    <rect x="370" y="176" width="260" height="374" rx="22" className="board-shadow" />
                    <rect x="376" y="170" width="248" height="368" rx="21" className="board-body" />
                    <rect x="384" y="178" width="232" height="352" rx="17" className="board-inner" />
                    <circle cx="395" cy="190" r="6" className="mount-hole" /><circle cx="605" cy="190" r="6" className="mount-hole" /><circle cx="395" cy="518" r="6" className="mount-hole" /><circle cx="605" cy="518" r="6" className="mount-hole" />
                    <path d="M 376 270 h-28 q-8 0-8 8 v35 q0 8 8 8 h28" className="usb-outer" /><rect x="342" y="282" width="31" height="16" rx="3" className="usb-port" />
                    <path d="M 376 414 h-20 q-8 0-8 8 v33 q0 8 8 8 h20" className="power-jack" /><rect x="352" y="421" width="24" height="26" rx="5" className="jack-center" />
                    <rect x="447" y="233" width="106" height="62" rx="8" className="board-chip" /><rect x="461" y="245" width="78" height="36" rx="3" className="board-chip-core" />
                    <path d="M 468 254 h64 M 468 261 h64 M 468 268 h64" className="chip-lines" />
                    <rect x="426" y="344" width="148" height="72" rx="7" className="main-chip" /><path d="M 441 357 h118 M 441 365 h118 M 441 373 h118" className="chip-lines" />
                    <rect x="449" y="447" width="102" height="31" rx="4" className="usb-chip" />
                    <circle cx="597" cy="338" r="8" className={`board-led ${ledOn ? "board-led-on" : ""}`} /><circle cx="597" cy="364" r="6" className="board-led-power" />
                    <text x="500" y="211" textAnchor="middle" className="board-wordmark">DC-LAB</text>
                    <text x="500" y="321" textAnchor="middle" className="board-model">UNO R3 · SIM</text>
                    <text x="500" y="501" textAnchor="middle" className="board-micro">DIGITAL LAB / REV 01</text>
                    <path d="M 390 307 h33 M 577 307 h31 M 390 426 h25 M 578 426 h30" className="board-traces" />
                  </g>
                  {Object.entries(BOARD_PINS).map(([name, point]) => boardPin(name, point))}
                  {project.parts.map(renderPart)}
                  {project.parts.flatMap((part) => [partNode(part, 0), partNode(part, 1)])}
                </g>
              </svg>
              <div className="stage-legend"><span><i className="legend-dot legend-board" /> Placa</span><span><i className="legend-dot legend-part" /> Componentes</span><span><i className="legend-line" /> Conexión</span></div>
            </div>
            <div className="canvas-footer"><div className="canvas-footer-left"><span className={`run-state-dot ${isRunning ? "run-state-active" : ""}`} />{isRunning ? "DEMO EN EJECUCIÓN" : "EN ESPERA"}<span className="footer-separator">/</span><span>{project.wires.length} conexiones</span><span className="footer-separator">/</span><span>{project.parts.length + 1} componentes</span></div><button className="console-toggle" onClick={() => setShowConsole((current) => !current)}><TerminalSquare size={14} /> Consola <ChevronDown size={13} className={!showConsole ? "chevron-closed" : ""} /></button></div>
          </div>
          {showConsole && <section className="console-panel" aria-label="Consola serial">
            <div className="console-head"><div className="console-tabs"><span className="console-tab-active"><TerminalSquare size={14} /> Serial</span><span className="console-muted-tab"><Activity size={13} /> Monitor</span><span className="baud-rate">9600 BAUD</span></div><div className="console-actions"><span className="console-connection"><span /> LOCAL</span><button onClick={clearLogs} title="Limpiar consola"><Trash2 size={14} /></button><button onClick={() => setShowConsole(false)} title="Cerrar consola"><X size={14} /></button></div></div>
            <div className="console-output" ref={consoleRef}>{logs.length ? logs.map((entry) => <div className={`console-line log-${entry.kind}`} key={entry.id}><span className="log-time">{entry.time}</span><span className="log-marker">{entry.kind === "ok" ? "✓" : entry.kind === "warn" ? "!" : "›"}</span><span>{entry.text}</span></div>) : <div className="console-empty">Sin eventos. Ejecuta la demo para ver actividad.</div>}</div>
            <div className="console-input-row"><span className="console-prompt">&gt;</span><input aria-label="Entrada de consola serial" placeholder="Escribe un comando serial…" onKeyDown={(event) => { if (event.key === "Enter" && event.currentTarget.value.trim()) { appendLog(`&gt; ${event.currentTarget.value.trim()}`); event.currentTarget.value = ""; } }} /><span className="console-input-hint">ENTER para enviar</span></div>
          </section>}
        </section>

        <aside className={`code-pane ${activeView === "code" ? "is-open" : ""}`}>
          <div className="code-pane-head"><div className="code-file-tab"><span className="file-indicator">C</span><span>sketch.ino</span><span className="file-dirty-dot" /></div><button className="code-more-button" title="Opciones de código" onClick={() => announce("El editor guarda automáticamente tu código en el borrador local") }><MoreHorizontal size={17} /></button></div>
          <div className="code-subbar"><span><span className="language-dot" /> ARDUINO / C++</span><button onClick={() => { navigator.clipboard?.writeText(project.code); announce("Código copiado"); }}><ArrowDownToLine size={13} className="copy-code-icon" /> Copiar</button></div>
          <div className="editor-wrap"><div className="line-numbers" aria-hidden="true">{project.code.split("\n").map((_, index) => <span key={index}>{index + 1}</span>)}</div><textarea ref={codeRef} className="code-editor" aria-label="Editor de código Arduino" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={project.code} onChange={(event) => updateProject({ code: event.target.value })} onKeyDown={handleCodeKeyDown} /></div>
          <div className="editor-info-bar"><span>Ln {Math.max(1, project.code.slice(0, codeRef.current?.selectionStart || 0).split("\n").length)}, Col 1</span><span>UTF-8</span><span>Arduino C++</span></div>
          <div className="sim-notice"><div className="sim-notice-icon"><Activity size={15} /></div><div><strong>Simulación demostrativa</strong><p>El LED alterna según <code>delay()</code>. Este modo no compila ni ejecuta firmware real.</p></div></div>
          <div className="code-pane-bottom"><div className="code-status"><span className={`status-led ${isRunning ? "status-led-live" : ""}`} />{isRunning ? "Simulando" : "Listo"}<span className="status-divider" />{project.code.split("\n").length} líneas</div><button className="keyboard-hint" onClick={saveProject}><kbd>⌘</kbd><kbd>S</kbd> Guardar</button></div>
          <button className="mobile-close-pane" onClick={() => setActiveView("circuit")}><X size={16} /> Volver al circuito</button>
        </aside>
      </main>

      {showProjects && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowProjects(false); }}>
        <section ref={dialogRef} className="project-dialog" role="dialog" aria-modal="true" aria-labelledby="projects-heading" tabIndex={-1}>
          <div className="dialog-head"><div><span className="eyebrow">BIBLIOTECA LOCAL</span><h2 id="projects-heading">Tus proyectos</h2></div><button className="subtle-icon-button" onClick={() => setShowProjects(false)} aria-label="Cerrar"><X size={18} /></button></div>
          <p className="dialog-description">Guardados solo en este navegador. Exporta un archivo para compartir una copia.</p>
          <div className="dialog-actions"><button className="new-project-button" onClick={startNewProject}><FilePlus2 size={16} /> Nuevo circuito</button><button className="import-dialog-button" onClick={() => fileRef.current?.click()}><Upload size={15} /> Importar JSON</button></div>
          <section className="starter-template-section" aria-labelledby="starter-templates-heading">
            <h3 id="starter-templates-heading">Plantillas rápidas</h3>
            <div className="starter-template-grid">{STARTER_TEMPLATES.map((template) => <button key={template.id} className="starter-template-card" onClick={() => startFromTemplate(template.id)}><strong>{template.title}</strong><span>{template.description}</span></button>)}</div>
            <p>El código de estas plantillas es de ejemplo; la demostración visual solo lee <code>delay()</code>.</p>
          </section>
          <div className="saved-project-list">{savedProjects.length === 0 ? <div className="no-projects"><div className="no-projects-icon"><FolderOpen size={22} /></div><strong>Aún no hay proyectos guardados</strong><span>Guarda este circuito para encontrarlo aquí.</span></div> : savedProjects.map((saved) => <div className="saved-project-row" key={saved.id}><div className="saved-project-icon"><Cpu size={17} /></div><div className="saved-project-copy"><strong>{saved.title}</strong><span>{saved.parts.length + 1} elementos · {saved.wires.length} conexiones</span></div><button onClick={() => openProject(saved)}><FolderOpen size={14} /> Abrir</button></div>)}</div>
          <div className="dialog-foot"><span><span className="save-dot" /> Almacenado en tu dispositivo</span><button onClick={() => setShowProjects(false)}>Cerrar</button></div>
        </section>
      </div>}
      {toast && <div className="toast-message" role="status"><Check size={15} />{toast}</div>}
      <div className="app-statusbar"><span><span className="statusbar-dot" /> DC-LAB 0.1 · VISTA PREVIA</span><span className="statusbar-right">PROTOTIPO LOCAL <span>•</span> SIN FIRMWARE REAL <button title="Ayuda" onClick={() => announce("DC-LAB es un prototipo de laboratorio. La emulación real se añadirá en futuras fases.")}><Settings2 size={13} /></button></span></div>
    </div>
  );
}
