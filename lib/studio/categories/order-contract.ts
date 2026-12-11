export type StudioVideoOrder = {
  subcategoryId: number;
  type: "videos" | "shorts";
  expectedIds: number[];
  videoIds: number[];
};

export type StudioVideoOrderResult = { ok: boolean; message?: string };

export type StudioVideoLayout = {
  type: "videos" | "shorts";
  subcategories: Omit<StudioVideoOrder, "type">[];
};

export function sameVideoOrder(
  left: readonly number[],
  right: readonly number[],
) {
  return (
    left.length === right.length &&
    left.every((id, index) => id === right[index])
  );
}
