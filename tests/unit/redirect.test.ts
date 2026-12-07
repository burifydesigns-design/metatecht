import { describe, expect, it } from "vitest";
import { safeInternalPath } from "@/lib/utils/redirect";

describe("safeInternalPath", () => {
  it("accepts a local absolute path and preserves query/hash", () => {
    expect(safeInternalPath("/app/projects?filter=active#recent")).toBe("/app/projects?filter=active#recent");
  });

  it("rejects protocol-relative and external URLs", () => {
    expect(safeInternalPath("//evil.example/path")).toBe("/app");
    expect(safeInternalPath("https://evil.example/path")).toBe("/app");
  });

  it("rejects backslash-based redirect tricks and malformed values", () => {
    expect(safeInternalPath("/\\evil.example/path")).toBe("/app");
    expect(safeInternalPath(null)).toBe("/app");
    expect(safeInternalPath("/safe", "/app/onboarding")).toBe("/safe");
  });
});
