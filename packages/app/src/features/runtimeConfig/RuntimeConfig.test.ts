import { afterEach, describe, expect, it, vi } from "vitest";
import { DefaultRuntimeConfig } from "./RuntimeConfig.js";
import { readRuntimeConfig, RUNTIME_CONFIG_GLOBAL } from "./readRuntimeConfig.js";

describe("RuntimeConfig", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("returns the values from config.json", () => {
        const config = new DefaultRuntimeConfig({ WEBINY_ADMIN_API_URL: "/api" });

        expect(config.get("WEBINY_ADMIN_API_URL")).toBe("/api");
        expect(config.get("MISSING")).toBeUndefined();
    });

    it("treats an empty value and the string 'undefined' as unset", () => {
        // An unset env var used to reach the admin as the string "undefined".
        const config = new DefaultRuntimeConfig({ A: "", B: "undefined" });

        expect(config.get("A")).toBeUndefined();
        expect(config.get("B")).toBeUndefined();
    });

    it("reads what the bootstrap stored, and nothing when it stored nothing", () => {
        // Outside a browser.
        expect(readRuntimeConfig()).toEqual({});

        vi.stubGlobal("window", {});
        expect(readRuntimeConfig()).toEqual({});

        vi.stubGlobal("window", {
            [RUNTIME_CONFIG_GLOBAL]: { WEBINY_ADMIN_API_URL: "https://api.example.com" }
        });
        expect(readRuntimeConfig()).toEqual({ WEBINY_ADMIN_API_URL: "https://api.example.com" });
    });
});
