export interface FeaturedPrivacyDecision {
  confirmFeatured?: boolean;
  removeFeatured?: boolean;
}

export class FeaturedPrivacyConfirmationError extends Error {
  constructor() {
    super(
      "Este vídeo está marcado como destaque. Confirme antes de retirá-lo da visibilidade pública.",
    );
  }
}

export function featuredPrivacyUpdate(
  privacy: number,
  featured: number,
  decision: FeaturedPrivacyDecision,
  previousPrivacy = 0,
) {
  if (
    privacy !== 0 &&
    featured > 0 &&
    (previousPrivacy === 0 || decision.removeFeatured) &&
    !decision.confirmFeatured
  ) {
    throw new FeaturedPrivacyConfirmationError();
  }
  return privacy !== 0 && decision.removeFeatured ? { featured: 0 } : {};
}
