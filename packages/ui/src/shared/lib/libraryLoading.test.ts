import { describe, expect, it, vi } from "vitest";

vi.mock("@app/store/authStore", () => ({ useAuthStore: vi.fn() }));
vi.mock("@app/store/libraryStore", () => ({ useLibraryStore: vi.fn() }));

import { isLibraryLoading } from "./libraryLoading";

describe("isLibraryLoading", () => {
  it("waits while the session is restored and until the first sync settles", () => {
    expect(isLibraryLoading("loading", 0, false)).toBe(true);
    expect(isLibraryLoading("signedIn", 0, false)).toBe(true);
  });
  it("lets an empty vault say so once the first sync is over", () => {
    expect(isLibraryLoading("signedIn", 0, true)).toBe(false);
  });
  it("never holds back songs, or the sign-in message", () => {
    expect(isLibraryLoading("signedIn", 1, false)).toBe(false);
    expect(isLibraryLoading("signedOut", 0, false)).toBe(false);
    expect(isLibraryLoading("disabled", 0, false)).toBe(false);
  });
});
