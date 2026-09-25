import assert from "node:assert/strict";
import test from "node:test";
import {
  FeaturedPrivacyConfirmationError,
  featuredPrivacyUpdate,
} from "../../lib/studio/content/featured-privacy";

test("unlisted featured videos require confirmation and honor removal", () => {
  assert.throws(
    () => featuredPrivacyUpdate(2, 2, {}),
    FeaturedPrivacyConfirmationError,
  );
  assert.deepEqual(featuredPrivacyUpdate(2, 2, { confirmFeatured: true }), {});
  assert.deepEqual(
    featuredPrivacyUpdate(2, 2, {
      confirmFeatured: true,
      removeFeatured: true,
    }),
    { featured: 0 },
  );
});

test("exige confirmação antes de privar um destaque", () => {
  assert.throws(
    () => featuredPrivacyUpdate(1, 2, {}),
    FeaturedPrivacyConfirmationError,
  );
  assert.throws(
    () => featuredPrivacyUpdate(1, 2, { removeFeatured: true }),
    FeaturedPrivacyConfirmationError,
  );
});
test("mantém a marcação por padrão e remove apenas por escolha explícita", () => {
  assert.deepEqual(featuredPrivacyUpdate(1, 2, { confirmFeatured: true }), {});
  assert.deepEqual(
    featuredPrivacyUpdate(1, 2, {
      confirmFeatured: true,
      removeFeatured: true,
    }),
    { featured: 0 },
  );
});
test("publicar novamente não remove a marcação", () => {
  assert.deepEqual(
    featuredPrivacyUpdate(0, 2, { removeFeatured: true }, 1),
    {},
  );
});
test("permite salvar vídeos sem destaque ou que já eram privados", () => {
  assert.deepEqual(featuredPrivacyUpdate(1, 0, {}), {});
  assert.deepEqual(featuredPrivacyUpdate(1, 2, {}, 1), {});
  assert.deepEqual(
    featuredPrivacyUpdate(
      1,
      0,
      { confirmFeatured: true, removeFeatured: true },
      1,
    ),
    { featured: 0 },
  );
});
