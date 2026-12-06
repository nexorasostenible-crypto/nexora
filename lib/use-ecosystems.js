'use client';

import { useEffect, useRef, useState } from 'react';
import { listDeletedProjects, listRevisions, workspaceKey } from './ecosystems';

const initial = { draft: '', revisions: [], activeId: null, scratchScenario: null, progressDraft: {}, deleted: {} };

function removeDeletedContent(workspace) {
  const deleted = workspace.deleted;
  const withoutDeleted = entries => Object.fromEntries(Object.entries(entries || {}).filter(([id]) => !deleted[id]));
  return {
    ...workspace,
    activeId: deleted[workspace.activeId] ? null : workspace.activeId,
    revisions: workspace.revisions.filter(item => !deleted[item.initiativeId]),
    planDrafts: withoutDeleted(workspace.planDrafts),
    scenarioDrafts: withoutDeleted(workspace.scenarioDrafts),
    connectionDrafts: withoutDeleted(workspace.connectionDrafts),
    projectProgressDrafts: withoutDeleted(workspace.projectProgressDrafts),
    poolingDrafts: withoutDeleted(workspace.poolingDrafts),
  };
}

export function useEcosystems(client, ownerId) {
  const [workspace, setWorkspace] = useState(initial);
  const [loaded, setLoaded] = useState(false);
  const [localError, setLocalError] = useState('');
  const [cloudError, setCloudError] = useState('');
  const [retry, setRetry] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [remote, setRemote] = useState(null);
  const state = useRef(initial);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(workspaceKey);
      if (raw) {
        const saved = JSON.parse(raw);
        if (!Array.isArray(saved?.revisions)) throw new Error('Invalid workspace');
        state.current = { ...initial, ...saved };
        setWorkspace(state.current);
      }
    } catch {
      setLocalError('No se pudo recuperar el espacio guardado en este navegador.');
    }
    setLoaded(true);
  }, []);

  function update(transform) {
    let next = transform(state.current);
    try {
      const stored = JSON.parse(localStorage.getItem(workspaceKey) || '{}');
      if (Array.isArray(stored.revisions)) {
        next = {
          ...next,
          deleted: { ...stored.deleted, ...next.deleted },
          revisions: [...new Map([...stored.revisions, ...next.revisions].map(item => [item.id, item])).values()],
        };
      }
    } catch {
      // The in-memory workspace remains available for retry and export.
    }
    next = removeDeletedContent(next);
    state.current = next;
    setWorkspace(next);
    try {
      localStorage.setItem(workspaceKey, JSON.stringify(next));
      setLocalError('');
    } catch {
      setLocalError('El navegador no pudo guardar esta copia local. Mantén abierta la página y reintenta la sincronización.');
    }
  }

  useEffect(() => {
    if (!client || !ownerId || !loaded) return;
    let current = true;
    const refresh = () => setRetry(value => value + 1);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    setSyncing(true);
    async function synchronize() {
      try {
        const cloudDeleted = await listDeletedProjects(client, ownerId);
        if (!current) return;
        if (cloudDeleted.length) {
          update(previous => ({
            ...previous, deleted: { ...previous.deleted, ...Object.fromEntries(cloudDeleted.map(id => [id, { ownerId, synced: true }])) },
          }));
        }
        for (const [id, deletion] of Object.entries(state.current.deleted)) {
          if (!current) return;
          if (deletion.synced || deletion.ownerId && deletion.ownerId !== ownerId) continue;
          const { error } = await client.rpc('delete_ecosystem', { p_initiative_id: id });
          if (error) throw error;
          if (!current) return;
          update(previous => ({ ...previous, deleted: { ...previous.deleted, [id]: { ownerId, synced: true } } }));
        }
        const incoming = await listRevisions(client, ownerId);
        if (!current) return;
        setRemote({ ownerId, revisions: incoming });
        const pending = state.current.revisions.filter(item => item.syncedTo !== ownerId && !item.syncedTo);
        for (const item of pending) {
          if (!current) return;
          if (state.current.deleted[item.initiativeId]) continue;
          const { syncedTo, ...snapshot } = item;
          const { error } = await client.from('ecosystem_revisions').upsert(
            { id: snapshot.id, snapshot }, { onConflict: 'id', ignoreDuplicates: true },
          );
          if (error) throw error;
          if (!current) return;
          update(previous => ({ ...previous, revisions: previous.revisions.map(revision =>
            revision.id === item.id ? { ...revision, syncedTo: ownerId } : revision) }));
        }
        if (current) setCloudError('');
      } catch {
        if (current) setCloudError('Hay cambios pendientes de respaldo en Supabase. Reintenta cuando tengas conexión.');
      } finally {
        if (current) setSyncing(false);
      }
    }
    void synchronize();
    return () => {
      current = false;
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [client, ownerId, loaded, retry]);

  function save(snapshot, { activate = true, savedAt = new Date().toISOString() } = {}) {
    const revision = { ...snapshot, id: crypto.randomUUID(), savedAt };
    update(previous => ({ ...previous, activeId: activate ? revision.initiativeId
      : revision.visibility === 'trashed' && previous.activeId === revision.initiativeId ? null : previous.activeId, revisions: [...previous.revisions, revision] }));
    setRetry(value => value + 1);
    return revision;
  }

  function deleteProject(initiativeId) {
    update(previous => ({
      ...previous,
      deleted: { ...previous.deleted, [initiativeId]: { ownerId: ownerId || null, synced: false } },
    }));
    setRemote(previous => previous && {
      ...previous, revisions: previous.revisions.filter(item => item.initiativeId !== initiativeId),
    });
    setRetry(value => value + 1);
  }

  const local = workspace.revisions.filter(item => !item.syncedTo || item.syncedTo === ownerId);
  return {
    workspace, loaded, update, save, deleteProject, localError, cloudError, syncing,
    revisions: [...new Map([...(remote?.ownerId === ownerId && remote ? remote.revisions : []), ...local].map(item => [item.id, item])).values()].filter(item => !workspace.deleted[item.initiativeId]),
    retrySync: () => { update(previous => previous); setRetry(value => value + 1); },
  };
}
