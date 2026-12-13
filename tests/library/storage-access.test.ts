import assert from "node:assert/strict";
import { test } from "node:test";
import { libraryError } from "../../lib/library/api-error";
import { libraryStorage, signedLibraryUrl } from "../../lib/library/storage";
import { LibraryStorageUnavailableError } from "../../lib/library/storage-error";

test("storage outage returns a safe retriable response and a later attempt can recover", async (t) => {
  const variables = [
    "SUPABASE_URL",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_STORAGE_BUCKET",
  ] as const;
  const original = variables.map((name) => process.env[name]);
  process.env.SUPABASE_URL = "https://storage.example.test";
  process.env.SUPABASE_SECRET_KEY = "test-service-key";
  process.env.SUPABASE_STORAGE_BUCKET = "test-bucket";
  t.after(() => {
    variables.forEach((name, index) => {
      if (original[index] === undefined) delete process.env[name];
      else process.env[name] = original[index];
    });
  });
  let online = false;
  t.mock.method(globalThis, "fetch", async () => {
    if (!online) throw new TypeError("private provider network failure");
    return Response.json({
      signedURL: "/object/sign/test-bucket/document.pdf?token=test",
    });
  });
  let failure: unknown;
  try {
    await signedLibraryUrl("test-bucket", "document.pdf");
    assert.fail("offline storage must not grant access");
  } catch (error) {
    failure = error;
  }
  assert.ok(failure instanceof LibraryStorageUnavailableError);
  const response = libraryError(failure);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.message, failure.message);
  assert.doesNotMatch(body.message, /provider|token|service-key|example\.test/);
  delete process.env.SUPABASE_URL;
  assert.throws(() => libraryStorage(), LibraryStorageUnavailableError);
  process.env.SUPABASE_URL = "https://storage.example.test";
  online = true;
  assert.match(
    await signedLibraryUrl("test-bucket", "document.pdf"),
    /\/object\/sign\/test-bucket\/document\.pdf/,
  );
});
