import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DefaultRuntimeConfig } from "./RuntimeConfig.js";

const respondWith = (response: Partial<Response>) => {
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
};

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

    it("loads config.json with the default cache mode, so the browser can revalidate it", async () => {
        const values = { WEBINY_ADMIN_API_URL: "https://api.example.com" };
        const fetchMock = respondWith({ ok: true, json: async () => values });

        const config = await DefaultRuntimeConfig.load();

        expect(fetchMock).toHaveBeenCalledWith("/config.json");
        expect(config.get("WEBINY_ADMIN_API_URL")).toBe("https://api.example.com");
    });

    it("rejects when config.json can't be loaded", async () => {
        respondWith({ ok: false, status: 404 });

        await expect(DefaultRuntimeConfig.load()).rejects.toThrow(
            "Loading /config.json failed with HTTP 404."
        );
    });
});
