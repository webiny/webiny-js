import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DefaultRuntimeConfig } from "./RuntimeConfig.js";

const values = (config: DefaultRuntimeConfig) => config.getAll();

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
        expect(values(DefaultRuntimeConfig.fromWindow())).toEqual({});

        vi.stubGlobal("window", {});
        expect(values(DefaultRuntimeConfig.fromWindow())).toEqual({});

        vi.stubGlobal("window", {
            __WEBINY_CONFIG__: { WEBINY_ADMIN_API_URL: "https://api.example.com" }
        });
        const config = DefaultRuntimeConfig.fromWindow();
        expect(config.get("WEBINY_ADMIN_API_URL")).toBe("https://api.example.com");
    });
});
