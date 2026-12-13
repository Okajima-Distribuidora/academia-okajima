export function moveLayoutVideo<T extends { id: number }>(
  current: Record<number, T[]>,
  sourceId: number,
  destinationId: number,
  videoId: number,
  insertionIndex?: number,
): Record<number, T[]> {
  const source = current[sourceId] ?? [];
  const from = source.findIndex((item) => item.id === videoId);
  if (from < 0) return current;
  const destination = current[destinationId] ?? [];
  const to = insertionIndex ?? destination.length;
  if (!Number.isInteger(to) || to < 0 || to > destination.length)
    return current;
  if (sourceId === destinationId) {
    const target = to - (from < to ? 1 : 0);
    if (target === from) return current;
    const reordered = [...source];
    reordered.splice(from, 1);
    reordered.splice(target, 0, source[from]);
    return { ...current, [sourceId]: reordered };
  }
  const next = [...destination];
  const existing = next.findIndex((item) => item.id === videoId);
  if (existing >= 0) next.splice(existing, 1);
  next.splice(to - (existing >= 0 && existing < to ? 1 : 0), 0, source[from]);
  return {
    ...current,
    [sourceId]: source.filter((item) => item.id !== videoId),
    [destinationId]: next,
  };
}

/** Move to a final, zero-based position, without making callers count drop gaps. */
export function moveLayoutVideoToPosition<T extends { id: number }>(
  current: Record<number, T[]>,
  sourceId: number,
  destinationId: number,
  videoId: number,
  position: number,
): Record<number, T[]> {
  const destination = current[destinationId];
  if (!destination) return current;
  const existing = destination.findIndex((video) => video.id === videoId);
  const remaining = destination.length - (existing >= 0 ? 1 : 0);
  if (!Number.isInteger(position) || position < 0 || position > remaining)
    return current;
  const insertion = position + (existing >= 0 && existing <= position ? 1 : 0);
  return moveLayoutVideo(current, sourceId, destinationId, videoId, insertion);
}
