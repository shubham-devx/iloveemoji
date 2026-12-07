"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createProject,
  createProjectId,
  deleteProject,
  deleteProjectTemplate,
  duplicateProject,
  getProject,
  getRecoveryDraft,
  listProjectTemplates,
  listProjects,
  renameProject,
  saveRecoveryDraft,
  saveProject,
  saveProjectTemplate,
  discardRecoveryDraft,
} from "@/lib/storage";
import type { EmojiProject, UserProjectTemplate } from "@/types/emoji";

export function useProjects() {
  const [projects, setProjects] = useState<EmojiProject[]>([]);
  const [templates, setTemplates] = useState<UserProjectTemplate[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await listProjects();
      setProjects(result.projects);
      setStorageWarning(result.warning);
      setStorageError(null);
      return result.projects;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not load local projects.");
      throw error;
    } finally {
      setStorageReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh().catch(() => {
      // The error is exposed to the workspace through storageError.
    });
  }, [refresh]);

  const save = useCallback(async (project: EmojiProject, refreshAfterSave = true) => {
    try {
      const saved = await saveProject(project);
      setStorageError(null);
      if (refreshAfterSave) await refresh();
      return saved;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not save the project.");
      throw error;
    }
  }, [refresh]);

  const create = useCallback(async (project: Parameters<typeof createProject>[0]) => {
    try {
      const saved = await createProject(project);
      await refresh();
      return saved;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not create the project.");
      throw error;
    }
  }, [refresh]);

  const duplicate = useCallback(async (id: string) => {
    try {
      const saved = await duplicateProject(id);
      await refresh();
      return saved;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not duplicate the project.");
      throw error;
    }
  }, [refresh]);

  const rename = useCallback(async (id: string, name: string) => {
    try {
      const saved = await renameProject(id, name);
      await refresh();
      return saved;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not rename the project.");
      throw error;
    }
  }, [refresh]);

  const remove = useCallback(async (id: string) => {
    try {
      await deleteProject(id);
      await refresh();
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not delete the project.");
      throw error;
    }
  }, [refresh]);

  const refreshTemplates = useCallback(async () => {
    try {
      const result = await listProjectTemplates();
      setTemplates(result.templates);
      setStorageWarning((current) => result.warning ?? current);
      setStorageError(null);
      return result.templates;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not load saved templates.");
      throw error;
    }
  }, []);

  const saveTemplate = useCallback(async (project: EmojiProject, name: string) => {
    try {
      const saved = await saveProjectTemplate(project, name);
      await refreshTemplates();
      return saved;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not save the template.");
      throw error;
    }
  }, [refreshTemplates]);

  const removeTemplate = useCallback(async (id: string) => {
    try {
      await deleteProjectTemplate(id);
      await refreshTemplates();
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not delete the template.");
      throw error;
    }
  }, [refreshTemplates]);

  const load = useCallback(async (id: string) => {
    try {
      const project = await getProject(id);
      setStorageError(null);
      return project;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not open the project.");
      throw error;
    }
  }, []);

  const saveRecovery = useCallback(async (project: EmojiProject) => {
    try {
      await saveRecoveryDraft(project);
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not save a recovery copy.");
      throw error;
    }
  }, []);

  const recover = useCallback(async (id?: string) => {
    try {
      return await getRecoveryDraft(id);
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not load recovery data.");
      throw error;
    }
  }, []);

  const dismissRecovery = useCallback(async (id: string) => {
    await discardRecoveryDraft(id);
  }, []);

  return {
    projects,
    templates,
    storageReady,
    storageError,
    storageWarning,
    refresh,
    refreshTemplates,
    save,
    create,
    duplicate,
    rename,
    remove,
    saveTemplate,
    removeTemplate,
    load,
    saveRecovery,
    recover,
    dismissRecovery,
    createProjectId,
  };
}
