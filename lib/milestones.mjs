export function achievedMilestones(records = []) {
  let first = false;
  let half = false;
  let goal = false;
  for (const { actual, target } of records) {
    if (!Number.isFinite(actual) || !Number.isFinite(target) || actual < 0 || target <= 0) continue;
    first ||= actual > 0;
    half ||= actual >= target / 2;
    goal ||= actual >= target;
  }
  return { first, half, goal };
}
