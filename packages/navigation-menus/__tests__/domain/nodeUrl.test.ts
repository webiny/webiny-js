import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import { resolveNodeUrl } from "~/api/domain/nodeUrl.js";
import type { ResolvedNodeUrl } from "~/api/domain/nodeUrl.js";

const createSettings = (values: Record<string, unknown>): NavigationResolvedSettings => ({
    levels: [],
    value: key => (Object.hasOwn(values, key) ? values[key] : undefined),
    source: () => undefined
});

type Row = [
    string | undefined,
    string | undefined,
    string | undefined,
    ResolvedNodeUrl | undefined
];

const rows: Row[] = [
    ["/about", "https://a.com/de", undefined, { url: "https://a.com/de/about", path: "/about" }],
    ["/about", undefined, "add", { url: "/about/", path: "/about/" }],
    ["https://x.com", "https://a.com", undefined, { url: "https://x.com", path: null }],
    ["#top", "https://a.com", undefined, { url: "#top", path: null }],
    ["javascript:alert(1)", "https://a.com", undefined, undefined],
    ["about", "https://a.com", undefined, undefined],
    ["/", "https://a.com/", "remove", { url: "https://a.com", path: "/" }],
    ["  ", undefined, undefined, undefined],
    [undefined, undefined, undefined, undefined]
];

describe("resolveNodeUrl", () => {
    it.each(rows)("value %j, baseUrl %j, trailingSlash %j", (value, baseUrl, slash, expected) => {
        const settings = createSettings({ baseUrl, trailingSlash: slash });
        expect(resolveNodeUrl(value, settings)).toEqual(expected);
    });
});
