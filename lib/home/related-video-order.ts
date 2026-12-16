export interface VideoPlacement {
  id: number;
  time: number;
  subcategoryId: number;
  subcategoryOrder: number;
  videoOrder: number;
}

function configuredOrder(a: VideoPlacement, b: VideoPlacement) {
  return (
    a.subcategoryOrder - b.subcategoryOrder ||
    a.subcategoryId - b.subcategoryId ||
    a.videoOrder - b.videoOrder ||
    b.time - a.time ||
    b.id - a.id
  );
}

function uniqueVideos(rows: VideoPlacement[]) {
  return [...new Set(rows.map((row) => row.id))];
}

export function relatedVideoSequence(
  placements: readonly VideoPlacement[],
  currentId: number,
  limit = 12,
) {
  const currentSubs = new Set(
    placements
      .filter((row) => row.id === currentId)
      .map((row) => row.subcategoryId),
  );
  // A fixed sequence prevents autoplay looping back to earlier subcategories
  // when the prioritized sidebar changes after navigating to another video.
  const sequence = uniqueVideos([...placements].sort(configuredOrder));
  const currentIndex = sequence.indexOf(currentId);
  const nextVideoId =
    currentIndex >= 0 ? (sequence[currentIndex + 1] ?? null) : null;
  const sharedSubcategoryVideos = new Set(
    placements
      .filter((row) => currentSubs.has(row.subcategoryId))
      .map((row) => row.id),
  );
  const subcategoryComplete =
    currentIndex >= 0 &&
    !sequence
      .slice(currentIndex + 1)
      .some((id) => sharedSubcategoryVideos.has(id));
  const prioritized = [...placements].sort(
    (a, b) =>
      Number(!currentSubs.has(a.subcategoryId)) -
        Number(!currentSubs.has(b.subcategoryId)) || configuredOrder(a, b),
  );
  const orderedIds = uniqueVideos(prioritized).filter((id) => id !== currentId);
  const relatedIds = orderedIds.slice(0, limit);
  // Keep the next lesson visible even if earlier lessons fill the list.
  if (nextVideoId !== null && limit > 0 && !relatedIds.includes(nextVideoId)) {
    relatedIds[relatedIds.length - 1] = nextVideoId;
    relatedIds.sort((a, b) => orderedIds.indexOf(a) - orderedIds.indexOf(b));
  }
  return { relatedIds, nextVideoId, subcategoryComplete };
}

export function videoEndAction({
  subcategoryComplete,
  hasMaterials,
  autoPlay,
  hasNextVideo,
}: {
  subcategoryComplete: boolean;
  hasMaterials: boolean;
  autoPlay: boolean;
  hasNextVideo: boolean;
}) {
  if (subcategoryComplete && hasMaterials) return "materials";
  return autoPlay && hasNextVideo ? "next-video" : "stop";
}

export function prioritizeCompletedMaterials({
  videoCompleted,
  subcategoryComplete,
  hasMaterials,
}: {
  videoCompleted: boolean;
  subcategoryComplete: boolean;
  hasMaterials: boolean;
}) {
  return videoCompleted && subcategoryComplete && hasMaterials;
}
