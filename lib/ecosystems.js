export const workspaceKey = 'nexora-ecosistemas-v1';
export const emptyScenario = { volume: '', rate: '', saving: '', cost: '', participants: '' };

export function latestRevisions(revisions) {
  const latest = new Map();
  const visibility = new Map();
  for (const revision of revisions) {
    const target = revision.visibility ? visibility : latest;
    const previous = target.get(revision.initiativeId);
    if (!previous || revision.savedAt > previous.savedAt ||
      (revision.savedAt === previous.savedAt && revision.id > previous.id)) {
      target.set(revision.initiativeId, revision);
    }
  }
  return [...latest.values()].map(revision => ({
    ...revision, inTrash: visibility.get(revision.initiativeId)?.visibility === 'trashed',
  })).sort((left, right) => right.savedAt.localeCompare(left.savedAt));
}

export async function listRevisions(client, ownerId) {
  const revisions = [];
  let cursor;
  for (;;) {
    let query = client.from('ecosystem_revisions').select('id, snapshot')
      .eq('owner_id', ownerId).order('id').limit(500);
    if (cursor) query = query.gt('id', cursor);
    const { data, error } = await query;
    if (error) throw error;
    revisions.push(...data.map(row => ({ ...row.snapshot, synced: true })));
    if (data.length < 500) return revisions;
    cursor = data.at(-1).id;
  }
}

export async function listDeletedProjects(client, ownerId) {
  const ids = [];
  let cursor;
  for (;;) {
    let query = client.from('deleted_ecosystems').select('initiative_id')
      .eq('owner_id', ownerId).order('initiative_id').limit(500);
    if (cursor) query = query.gt('initiative_id', cursor);
    const { data, error } = await query;
    if (error) throw error;
    ids.push(...data.map(row => row.initiative_id));
    if (data.length < 500) return ids;
    cursor = data.at(-1).initiative_id;
  }
}
