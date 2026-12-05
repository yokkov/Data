import { describe, expect, it } from "vitest";
import { DEFAULT_API_VERSION, loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("throws when the access token is missing", () => {
    expect(() => loadConfig({})).toThrow(/IG_ACCESS_TOKEN/);
  });

  it("uses the default API version and no user id", () => {
    const config = loadConfig({ IG_ACCESS_TOKEN: " tok " });
    expect(config).toMatchObject({ accessToken: "tok", apiVersion: DEFAULT_API_VERSION, userId: undefined });
  });

  it("accepts a custom version and numeric user id", () => {
    const config = loadConfig({ IG_ACCESS_TOKEN: "t", IG_API_VERSION: "v24.0", IG_USER_ID: "123" });
    expect(config.apiVersion).toBe("v24.0");
    expect(config.userId).toBe("123");
  });

  it("rejects a malformed version or user id", () => {
    expect(() => loadConfig({ IG_ACCESS_TOKEN: "t", IG_API_VERSION: "23" })).toThrow(/IG_API_VERSION/);
    expect(() => loadConfig({ IG_ACCESS_TOKEN: "t", IG_USER_ID: "abc" })).toThrow(/IG_USER_ID/);
  });
});
