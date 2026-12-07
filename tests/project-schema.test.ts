import { describe, expect, it } from "vitest";
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  MAX_PROJECT_FILE_BYTES,
  parseProject,
  parseProjectFile,
  ProjectSchemaError,
  serializeProjectFile,
} from "../lib/project-schema";
import { INITIAL_PROJECT } from "../lib/presets";

describe("local project schema", () => {
  it("migrates legacy records with missing schema and timeline defaults", () => {
    const legacyProject: Record<string, unknown> = { ...INITIAL_PROJECT };
    delete legacyProject.schemaVersion;
    delete legacyProject.createdAt;
    delete legacyProject.timelineDuration;
    delete legacyProject.timelineSpeed;
    const migrated = parseProject(legacyProject);

    expect(migrated.schemaVersion).toBe(CURRENT_PROJECT_SCHEMA_VERSION);
    expect(migrated.createdAt).toBe(INITIAL_PROJECT.updatedAt);
    expect(migrated.timelineDuration).toBe(10);
    expect(migrated.timelineSpeed).toBe(1);
  });

  it("round trips the versioned project file envelope", () => {
    const decoded = parseProjectFile(serializeProjectFile(INITIAL_PROJECT));

    expect(decoded).toEqual({ ...INITIAL_PROJECT, schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION });
  });

  it("rejects newer schemas, malformed JSON, and oversized imports", () => {
    expect(() => parseProject({ ...INITIAL_PROJECT, schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION + 1 }))
      .toThrow("newer version");
    expect(() => parseProjectFile("{"))
      .toThrow(ProjectSchemaError);
    expect(() => parseProjectFile(" ".repeat(MAX_PROJECT_FILE_BYTES + 1)))
      .toThrow("smaller than 5 MB");
  });
});
