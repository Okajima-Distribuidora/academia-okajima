// Safe to return to the browser; never include provider URLs or credentials.
export class LibraryStorageUnavailableError extends Error {
  constructor() {
    super(
      "Não foi possível acessar este arquivo agora. Tente novamente em instantes.",
    );
    this.name = "LibraryStorageUnavailableError";
  }
}
