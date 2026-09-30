export type StudioVideoMoveType = "videos" | "shorts";

export type StudioVideoSubcategoryMove = {
  publicId: string;
  sourceId: number;
  destinationId: number;
  type: StudioVideoMoveType;
};

export type StudioVideoSubcategoryMoveResult = {
  ok: boolean;
  message?: string;
};
