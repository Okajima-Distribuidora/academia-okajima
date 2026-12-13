import assert from "node:assert/strict";
import { test } from "node:test";
import { libraryPublicationIssues } from "../../lib/library/publication";

test("publication readiness requires title, active classification and a ready PDF", () => {
  assert.deepEqual(
    libraryPublicationIssues({
      title: "Revista",
      classified: true,
      versionId: "v1",
    }),
    [],
  );
  assert.deepEqual(
    libraryPublicationIssues({
      title: "Revista legada",
      classified: false,
      versionId: "v1",
    }),
    ["classification"],
  );
  assert.deepEqual(
    libraryPublicationIssues({
      title: "  ",
      classified: false,
      versionId: null,
    }),
    ["title", "classification", "pdf"],
  );
});
