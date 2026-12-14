export function requiresVideoCategory(isShort: boolean, hasCategory: boolean) {
  return !isShort && !hasCategory;
}

export class VideoCategoryRequiredError extends Error {
  constructor() {
    super(
      "Vídeos sem categoria ativa ficam privados. Vincule uma categoria antes de publicar.",
    );
  }
}
