export const workspaceKey = 'nexora-ecosistemas-v1';
export const emptyScenario = { volume: '', rate: '', saving: '', cost: '', participants: '' };

export function latestRevisions(revisions) {
  const latest = new Map();
  for (const revision of revisions) {
    const previous = latest.get(revision.initiativeId);
    if (!previous || revision.savedAt >= previous.savedAt) latest.set(revision.initiativeId, revision);
  }
  return [...latest.values()].sort((left, right) => right.savedAt.localeCompare(left.savedAt));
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
