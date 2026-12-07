import { createEmojiSvg } from "@/lib/export";
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  MAX_PROJECT_FILE_BYTES,
  parseProject,
  parseProjectFile,
  parseProjectTemplate,
  ProjectSchemaError,
} from "@/lib/project-schema";
import { isSafeId, stripControlChars } from "@/lib/security";
import type { EmojiProject, ProjectAsset, ProjectDraft, UserProjectTemplate } from "@/types/emoji";

const DB_NAME = "emoji-studio";
const DB_VERSION = 2;
const PROJECTS = "projects";
const TEMPLATES = "templates";
const ASSETS = "assets";
const THUMBNAILS = "thumbnails";
const RECOVERY = "recovery";
const QUARANTINE = "quarantine";
const MAX_ASSET_BYTES = 25 * 1024 * 1024;
const ASSET_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

type RecoveryRecord = { id: string; project: EmojiProject; savedAt: number };
type ThumbnailRecord = { projectId: string; blob: Blob; updatedAt: number };
type QuarantinedRecord = { id: string; source: string; recordId: string; value: unknown; reason: string; quarantinedAt: number };

export type ProjectLibrary = { projects: EmojiProject[]; warning: string | null };
export type TemplateLibrary = { templates: UserProjectTemplate[]; warning: string | null };
export type StorageErrorKind = "unavailable" | "quota" | "corrupt" | "unknown";

export class ProjectStorageError extends Error {
  constructor(message: string, readonly kind: StorageErrorKind, options?: ErrorOptions) {
    super(message, options);
    this.name = "ProjectStorageError";
  }
}

function toStorageError(error: unknown, action: string): ProjectStorageError {
  if (error instanceof ProjectStorageError) return error;
  if (error instanceof ProjectSchemaError) return new ProjectStorageError(error.message, "corrupt", { cause: error });
  if (error instanceof DOMException && error.name === "QuotaExceededError") {
    return new ProjectStorageError("Device storage is full. Delete some projects or free space, then try again.", "quota", { cause: error });
  }
  if (error instanceof DOMException && ["SecurityError", "NotAllowedError"].includes(error.name)) {
    return new ProjectStorageError("Browser storage is blocked. Allow local storage for this site and try again.", "unavailable", { cause: error });
  }
  if (error instanceof Error && /indexeddb|storage is not available|blocked/i.test(error.message)) {
    return new ProjectStorageError(error.message, "unavailable", { cause: error });
  }
  return new ProjectStorageError(error instanceof Error ? `${action}: ${error.message}` : `${action}.`, "unknown", {
    ...(error instanceof Error ? { cause: error } : {}),
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new ProjectStorageError("IndexedDB is not available in this browser.", "unavailable"));
      return;
    }

    let settled = false;
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const database = request.result;
      const transaction = request.transaction;
      if (!database.objectStoreNames.contains(PROJECTS)) {
        database.createObjectStore(PROJECTS, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(TEMPLATES)) database.createObjectStore(TEMPLATES, { keyPath: "id" });
      if (!database.objectStoreNames.contains(ASSETS)) database.createObjectStore(ASSETS, { keyPath: "id" });
      if (!database.objectStoreNames.contains(THUMBNAILS)) database.createObjectStore(THUMBNAILS, { keyPath: "projectId" });
      if (!database.objectStoreNames.contains(RECOVERY)) database.createObjectStore(RECOVERY, { keyPath: "id" });
      if (!database.objectStoreNames.contains(QUARANTINE)) database.createObjectStore(QUARANTINE, { keyPath: "id" });

      if (event.oldVersion > 0 && event.oldVersion < 2 && transaction) {
        const cursorRequest = transaction.objectStore(PROJECTS).openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          try {
            cursor.update(parseProject(cursor.value));
          } catch {
            // Invalid records are retained and quarantined when the project list is read.
          }
          cursor.continue();
        };
      }
    };
    request.onblocked = () => {
      settled = true;
      reject(new ProjectStorageError("Close other iloveemoji tabs so local project storage can be upgraded.", "unavailable"));
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(toStorageError(request.error, "Could not open local project storage"));
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

function runTransaction(
  storeNames: string | string[],
  mode: IDBTransactionMode,
  action: (transaction: IDBTransaction) => void,
  actionLabel: string,
): Promise<void> {
  return openDatabase().then((database) => new Promise<void>((resolve, reject) => {
    let failure: unknown;
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(storeNames, mode);
      action(transaction);
    } catch (error) {
      database.close();
      reject(toStorageError(error, actionLabel));
      return;
    }

    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      failure = transaction.error;
    };
    transaction.onabort = () => {
      database.close();
      reject(toStorageError(failure ?? transaction.error, actionLabel));
    };
  }));
}

function readRequest<T>(storeName: string, createRequest: (store: IDBObjectStore) => IDBRequest<T>, action: string): Promise<T> {
  let result: T;
  return runTransaction(storeName, "readonly", (transaction) => {
    const request = createRequest(transaction.objectStore(storeName));
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => { /* The transaction handler reports the failure. */ };
  }, action).then(() => result);
}

function makeId(prefix: string): string {
  return `${prefix}-${typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
}

export function createProjectId(): string {
  return makeId("project");
}

function recoveryId(projectId: string): string {
  return projectId === "untitled" ? "active-draft" : projectId;
}

function makeThumbnail(project: EmojiProject): Blob {
  return new Blob([createEmojiSvg(project)], { type: "image/svg+xml;charset=utf-8" });
}

async function quarantine(source: string, recordId: string, value: unknown, reason: string, removeFromSource = false): Promise<void> {
  const record: QuarantinedRecord = {
    id: `${source}:${recordId}`,
    source,
    recordId,
    value,
    reason,
    quarantinedAt: Date.now(),
  };
  const stores = removeFromSource ? [QUARANTINE, source] : [QUARANTINE];
  await runTransaction(stores, "readwrite", (transaction) => {
    transaction.objectStore(QUARANTINE).put(record);
    if (removeFromSource) transaction.objectStore(source).delete(recordId);
  }, "Could not preserve a damaged local record");
}

export async function listProjects(): Promise<ProjectLibrary> {
  const records = await readRequest<unknown[]>(PROJECTS, (store) => store.getAll(), "Could not load projects") ?? [];
  const projects: EmojiProject[] = [];
  const invalid: { id: string; value: unknown; reason: string }[] = [];
  for (const value of records) {
    try {
      projects.push(parseProject(value));
    } catch (error) {
      const id = value && typeof value === "object" && "id" in value && typeof value.id === "string" ? value.id : makeId("damaged");
      invalid.push({ id, value, reason: error instanceof Error ? error.message : "Invalid project data." });
    }
  }
  for (const record of invalid) await quarantine(PROJECTS, record.id, record.value, record.reason, true);
  projects.sort((left, right) => right.updatedAt - left.updatedAt);
  return {
    projects,
    warning: invalid.length ? `${invalid.length} damaged project${invalid.length === 1 ? " was" : "s were"} preserved in recovery and hidden from the project list.` : null,
  };
}

export async function getProject(id: string): Promise<EmojiProject | null> {
  if (!isSafeId(id)) throw new ProjectStorageError("Invalid project identifier.", "corrupt");
  const value = await readRequest<unknown>(PROJECTS, (store) => store.get(id), "Could not load the project");
  if (value === undefined) return null;
  try {
    return parseProject(value);
  } catch (error) {
    await quarantine(PROJECTS, id, value, error instanceof Error ? error.message : "Invalid project data.", true);
    throw toStorageError(error, "This project is damaged and was preserved in recovery");
  }
}

export async function saveRecoveryDraft(project: EmojiProject): Promise<void> {
  const validProject = parseProject(project);
  const record: RecoveryRecord = { id: recoveryId(validProject.id), project: validProject, savedAt: Date.now() };
  await runTransaction(RECOVERY, "readwrite", (transaction) => {
    transaction.objectStore(RECOVERY).put(record);
  }, "Could not create a recovery copy");
}

export async function getRecoveryDraft(id?: string): Promise<RecoveryRecord | null> {
  const records = id
    ? [await readRequest<RecoveryRecord | undefined>(RECOVERY, (store) => store.get(recoveryId(id)), "Could not load project recovery")]
    : await readRequest<RecoveryRecord[]>(RECOVERY, (store) => store.getAll(), "Could not load project recovery") ?? [];
  const record = records.filter((item): item is RecoveryRecord => Boolean(item))
    .sort((left, right) => right.savedAt - left.savedAt)[0];
  if (!record) return null;
  try {
    return { ...record, project: parseProject(record.project) };
  } catch (error) {
    await quarantine(RECOVERY, record.id, record, error instanceof Error ? error.message : "Invalid recovery data.");
    await discardRecoveryDraft(record.id);
    return null;
  }
}

export async function discardRecoveryDraft(id: string): Promise<void> {
  await runTransaction(RECOVERY, "readwrite", (transaction) => {
    transaction.objectStore(RECOVERY).delete(recoveryId(id));
  }, "Could not clear the recovery copy");
}

export async function saveProject(project: EmojiProject): Promise<EmojiProject> {
  const validProject = parseProject(project);
  const savedProject = parseProject({ ...validProject, updatedAt: Date.now() });
  const thumbnail = makeThumbnail(savedProject);
  await runTransaction([PROJECTS, THUMBNAILS, RECOVERY], "readwrite", (transaction) => {
    transaction.objectStore(PROJECTS).put(savedProject);
    transaction.objectStore(THUMBNAILS).put({ projectId: savedProject.id, blob: thumbnail, updatedAt: savedProject.updatedAt } satisfies ThumbnailRecord);
    const recoveryStore = transaction.objectStore(RECOVERY);
    recoveryStore.delete(recoveryId(savedProject.id));
  }, "Could not save the project");
  return savedProject;
}

export async function createProject(project: ProjectDraft): Promise<EmojiProject> {
  const now = Date.now();
  return saveProject({
    ...project,
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    id: project.id ?? makeId("project"),
    createdAt: project.createdAt ?? now,
    updatedAt: project.updatedAt ?? now,
  });
}

export async function renameProject(id: string, name: string): Promise<EmojiProject> {
  const normalizedName = name.trim();
  if (!normalizedName || normalizedName.length > 80) {
    throw new ProjectStorageError("Project names must be between 1 and 80 characters.", "corrupt");
  }
  const project = await getProject(id);
  if (!project) throw new ProjectStorageError("This project no longer exists.", "corrupt");
  return saveProject({ ...project, name: normalizedName });
}

export async function duplicateProject(id: string): Promise<EmojiProject> {
  const project = await getProject(id);
  if (!project) throw new ProjectStorageError("This project no longer exists.", "corrupt");
  const now = Date.now();
  const copyId = makeId("project");
  const copy = parseProject({
    ...project,
    id: copyId,
    name: `${project.name} copy`.slice(0, 80),
    createdAt: now,
    updatedAt: now,
    elements: project.elements?.map((element) => ({
      ...element,
      id: makeId("layer"),
      animationTracks: element.animationTracks?.map((track) => ({ ...track, id: makeId("track") })),
      visualEffects: element.visualEffects?.map((effect) => ({ ...effect, id: makeId("effect") })),
    })),
  });
  const assets = await listProjectAssets(id);
  const saved = await saveProject(copy);
  if (assets.length) {
    await runTransaction(ASSETS, "readwrite", (transaction) => {
      const store = transaction.objectStore(ASSETS);
      for (const asset of assets) store.put({ ...asset, id: makeId("asset"), projectId: copyId });
    }, "Could not duplicate project assets");
  }
  return saved;
}

export async function deleteProject(id: string): Promise<void> {
  if (!isSafeId(id)) throw new ProjectStorageError("Invalid project identifier.", "corrupt");
  await runTransaction([PROJECTS, ASSETS, THUMBNAILS, RECOVERY], "readwrite", (transaction) => {
    transaction.objectStore(PROJECTS).delete(id);
    transaction.objectStore(THUMBNAILS).delete(id);
    transaction.objectStore(RECOVERY).delete(recoveryId(id));
    const assets = transaction.objectStore(ASSETS);
    const request = assets.getAll();
    request.onsuccess = () => {
      for (const asset of request.result as ProjectAsset[]) {
        if (asset.projectId === id) assets.delete(asset.id);
      }
    };
  }, "Could not delete the project");
}

export async function listProjectTemplates(): Promise<TemplateLibrary> {
  const records = await readRequest<unknown[]>(TEMPLATES, (store) => store.getAll(), "Could not load saved templates") ?? [];
  const templates: UserProjectTemplate[] = [];
  const invalid: { id: string; value: unknown; reason: string }[] = [];
  for (const value of records) {
    try {
      templates.push(parseProjectTemplate(value));
    } catch (error) {
      const id = value && typeof value === "object" && "id" in value && typeof value.id === "string" ? value.id : makeId("damaged");
      invalid.push({ id, value, reason: error instanceof Error ? error.message : "Invalid template data." });
    }
  }
  for (const record of invalid) await quarantine(TEMPLATES, record.id, record.value, record.reason, true);
  templates.sort((left, right) => right.updatedAt - left.updatedAt);
  return { templates, warning: invalid.length ? `${invalid.length} damaged template${invalid.length === 1 ? " was" : "s were"} preserved in recovery.` : null };
}

export async function saveProjectTemplate(project: EmojiProject, name: string): Promise<UserProjectTemplate> {
  const templateName = name.trim();
  if (!templateName || templateName.length > 80) {
    throw new ProjectStorageError("Template names must be between 1 and 80 characters.", "corrupt");
  }
  const now = Date.now();
  const template: UserProjectTemplate = {
    id: makeId("template"),
    name: templateName,
    project: parseProject({ ...project, id: makeId("template-project"), name: templateName, createdAt: now, updatedAt: now }),
    createdAt: now,
    updatedAt: now,
  };
  await runTransaction(TEMPLATES, "readwrite", (transaction) => {
    transaction.objectStore(TEMPLATES).put(template);
  }, "Could not save the template");
  return template;
}

export async function deleteProjectTemplate(id: string): Promise<void> {
  if (!isSafeId(id)) throw new ProjectStorageError("Invalid template identifier.", "corrupt");
  await runTransaction(TEMPLATES, "readwrite", (transaction) => {
    transaction.objectStore(TEMPLATES).delete(id);
  }, "Could not delete the template");
}

const SAFE_THUMBNAIL_TYPES = new Set(["image/svg+xml", "image/png", "image/jpeg", "image/webp"]);

export async function getProjectThumbnail(id: string): Promise<Blob | null> {
  if (!isSafeId(id)) return null;
  const record = await readRequest<ThumbnailRecord | undefined>(THUMBNAILS, (store) => store.get(id), "Could not load the project thumbnail");
  const blob = record?.blob;
  if (!(blob instanceof Blob) || blob.size === 0 || blob.size > MAX_PROJECT_FILE_BYTES) return null;
  if (!SAFE_THUMBNAIL_TYPES.has(blob.type.split(";")[0])) return null;
  return blob;
}

export async function listProjectAssets(projectId: string): Promise<ProjectAsset[]> {
  if (!isSafeId(projectId)) return [];
  const assets = await readRequest<ProjectAsset[]>(ASSETS, (store) => store.getAll(), "Could not load custom assets") ?? [];
  return assets.filter((asset) => asset.projectId === projectId);
}

export async function saveProjectAsset(projectId: string, name: string, blob: Blob): Promise<ProjectAsset> {
  if (!isSafeId(projectId)) {
    throw new ProjectStorageError("Invalid project identifier.", "corrupt");
  }
  if (!ASSET_TYPES.includes(blob.type) || blob.size === 0 || blob.size > MAX_ASSET_BYTES) {
    throw new ProjectStorageError("Choose a non-empty PNG, JPEG, WebP, or GIF asset smaller than 25 MB.", "corrupt");
  }
  const asset: ProjectAsset = {
    id: makeId("asset"),
    projectId,
    name: stripControlChars(name, false).trim().slice(0, 120) || "Custom asset",
    mimeType: blob.type,
    blob,
    createdAt: Date.now(),
  };
  await runTransaction(ASSETS, "readwrite", (transaction) => {
    transaction.objectStore(ASSETS).put(asset);
  }, "Could not save the custom asset");
  return asset;
}

export async function deleteProjectAsset(id: string): Promise<void> {
  if (!isSafeId(id)) throw new ProjectStorageError("Invalid asset identifier.", "corrupt");
  await runTransaction(ASSETS, "readwrite", (transaction) => {
    transaction.objectStore(ASSETS).delete(id);
  }, "Could not delete the custom asset");
}

export function exportProjectJson(project: EmojiProject): Blob {
  return new Blob([JSON.stringify({
    format: "mimo-emoji-project",
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    project: parseProject(project),
  }, null, 2)], { type: "application/json" });
}

export function importProjectJson(text: string): EmojiProject {
  const imported = parseProjectFile(text);
  const now = Date.now();
  return {
    ...imported,
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    id: makeId("project"),
    name: imported.name.slice(0, 74) + " copy",
    createdAt: now,
    updatedAt: now,
  };
}
