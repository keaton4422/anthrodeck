import { useState, useEffect, useCallback } from 'react';

export function useProject() {
  const [projectPath, setProjectPath] = useState<string | null>(null);
  // The computer the project is on: null for this one, else the remote host (Settings → Remote).
  const [projectHost, setProjectHost] = useState<string | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // The saved project: on mount, and again after Settings may have dropped it (forgetting the
  // computer it was on).
  const reload = useCallback(() => {
    void window.electronAPI.projectGet().then((p) => {
      setProjectPath(p ?? null);
      if (p) refreshFiles(p); else setFiles([]);
    });
    void window.electronAPI.projectHost().then(setProjectHost);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(reload, [reload]);

  const refreshFiles = useCallback(async (overridePath?: string) => {
    const root = overridePath ?? projectPath;
    if (!root) return;
    setLoading(true);
    try {
      const list = await window.electronAPI.fsList();
      setFiles(list);
    } catch {
      setFiles([]);
    } finally {
      setLoading(false);
    }
  }, [projectPath]);

  // Returns the folder picked, or null if the dialog was cancelled.
  const openFolder = useCallback(async (): Promise<string | null> => {
    const p = await window.electronAPI.projectOpenDialog();
    if (!p) return null;
    await window.electronAPI.projectSet(p);
    setProjectPath(p);
    await refreshFiles(p);
    return p;
  }, [refreshFiles]);

  // Switch to a folder chosen elsewhere (a project on the pit wall, or a reopened session's folder).
  const adoptProject = useCallback(async (p: string, host: string | null = null) => {
    await window.electronAPI.projectSet(p, host);
    setProjectPath(p);
    setProjectHost(host);
    await refreshFiles(p);
  }, [refreshFiles]);

  return { projectPath, projectHost, files, loading, openFolder, refreshFiles, adoptProject, reload };
}
