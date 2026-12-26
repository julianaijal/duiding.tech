const MS_PER_HOUR = 60 * 60 * 1000;

export function classifyStaleness(fetchedAt, now, thresholdHours) {
  if (fetchedAt == null) {
    return { state: "unknown", ageHours: null, fetchedAt: null };
  }
  const parsed = new Date(fetchedAt);
  if (Number.isNaN(parsed.getTime())) {
    return { state: "unknown", ageHours: null, fetchedAt };
  }
  const deltaMs = now.getTime() - parsed.getTime();
  const ageHours = deltaMs <= 0 ? 0 : Math.floor(deltaMs / MS_PER_HOUR);
  return {
    state: ageHours > thresholdHours ? "stale" : "fresh",
    ageHours,
    fetchedAt,
  };
}
