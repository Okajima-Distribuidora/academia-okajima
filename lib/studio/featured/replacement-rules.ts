export interface FeaturedState {
  has_category: boolean;
  id: number;
  featured: number;
  featured_substitute_id: number | null;
  featured_reserved_position: number | null;
  featured_reserved_at: Date | null;
  privacy: number;
  approved: number;
  converted: number;
  is_movie: number;
  is_short: number;
  live_time: number;
  upload_status: string;
  deleted_at: Date | null;
  time: number;
  publication_date: number;
}

export function isFeaturedEligible(video: FeaturedState) {
  return (
    video.has_category &&
    video.privacy === 0 &&
    video.approved === 1 &&
    video.converted !== 2 &&
    video.is_movie === 0 &&
    video.is_short === 0 &&
    video.live_time === 0 &&
    video.upload_status === "ready" &&
    !video.deleted_at
  );
}

export function reconcileFeaturedState(
  input: FeaturedState[],
  count: number,
  now: Date,
  selectedIds?: number[],
) {
  const videos = input.map((video) => ({ ...video }));
  const byId = new Map(videos.map((video) => [video.id, video]));
  const substitutes = new Set(
    videos.flatMap((video) =>
      video.featured_substitute_id === null
        ? []
        : [video.featured_substitute_id],
    ),
  );
  for (const video of videos) {
    if (
      video.featured > 0 &&
      video.privacy !== 0 &&
      !video.deleted_at &&
      !substitutes.has(video.id) &&
      video.featured_reserved_position === null
    ) {
      video.featured_reserved_position = video.featured;
      video.featured_reserved_at = now;
    }
  }
  let order = videos
    .filter((video) => isFeaturedEligible(video) && video.featured > 0)
    .sort((a, b) => a.featured - b.featured || b.time - a.time || b.id - a.id)
    .map((video) => video.id);
  const reservations = videos
    .filter((video) => video.featured_reserved_position !== null)
    .sort(
      (a, b) =>
        (a.featured_reserved_position ?? 0) -
          (b.featured_reserved_position ?? 0) || a.id - b.id,
    );
  for (const original of reservations) {
    if (original.featured === 0 || original.deleted_at) {
      original.featured_reserved_position = null;
      original.featured_reserved_at = null;
      original.featured_substitute_id = null;
    } else if (isFeaturedEligible(original)) {
      order = order.filter(
        (id) => id !== original.id && id !== original.featured_substitute_id,
      );
      order.splice(
        Math.min(
          original.featured_reserved_position! - 1,
          count - 1,
          order.length,
        ),
        0,
        original.id,
      );
      original.featured_reserved_position = null;
      original.featured_reserved_at = null;
      original.featured_substitute_id = null;
    }
  }
  if (selectedIds) {
    if (
      new Set(selectedIds).size !== selectedIds.length ||
      selectedIds.length > count ||
      selectedIds.some(
        (id) => !byId.has(id) || !isFeaturedEligible(byId.get(id)!),
      )
    ) {
      throw new Error(
        "A seleção mudou. Selecione apenas vídeos públicos com categoria e subcategoria ativas.",
      );
    }
    order = [...selectedIds];
  }
  order = order.slice(0, count);
  const newest = videos
    .filter(isFeaturedEligible)
    .sort(
      (a, b) =>
        Math.max(b.publication_date, b.time) -
          Math.max(a.publication_date, a.time) || b.id - a.id,
    );
  for (const original of reservations.filter(
    (video) => video.featured_reserved_position !== null,
  )) {
    if (
      original.featured_substitute_id !== null &&
      order.includes(original.featured_substitute_id)
    )
      continue;
    original.featured_substitute_id = null;
    if (order.length >= count) continue;
    const candidate = newest.find((video) => !order.includes(video.id));
    if (candidate) {
      original.featured_substitute_id = candidate.id;
      order.push(candidate.id);
    }
  }
  for (const video of newest) {
    if (order.length >= count) break;
    if (!order.includes(video.id)) order.push(video.id);
  }
  for (const video of videos) {
    video.featured =
      video.featured_reserved_position ??
      (order.includes(video.id) ? order.indexOf(video.id) + 1 : 0);
  }
  return videos;
}
