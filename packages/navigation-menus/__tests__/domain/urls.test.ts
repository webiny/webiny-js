import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { buildMenuUrl } from "~/api/domain/urls.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

type Row = [string, string | undefined, TrailingSlashMode | undefined, string | undefined];

const rows: Row[] = [
    ["/about", "https://www.siemens.com/de", undefined, "https://www.siemens.com/de/about"],
    ["about", "https://a.com/", undefined, "https://a.com/about"],
    ["//about", "https://a.com", undefined, "//about"],
    ["/about", undefined, undefined, "/about"],
    [" /about ", undefined, "add", "/about/"],
    ["/about/", "https://a.com", "remove", "https://a.com/about"],
    ["/", "https://a.com", "remove", "https://a.com"],
    ["/", undefined, "remove", "/"],
    ["/files/report.pdf", undefined, "add", "/files/report.pdf"],
    ["/a?q=1#x", undefined, "add", "/a/?q=1#x"],
    ["#top", "https://a.com", "add", "#top"],
    ["?page=2", "https://a.com", "add", "?page=2"],
    ["MAILTO:a@b.c", "https://a.com", "add", "MAILTO:a@b.c"],
    ["https://x.com/a", "https://a.com", "add", "https://x.com/a"],
    ["tel:+385123", "https://a.com", "add", "tel:+385123"],
    ["/v1.2/docs", undefined, "add", "/v1.2/docs/"],
    ["/a/?q=1", undefined, "remove", "/a?q=1"],
    ["  ", "https://a.com", "add", undefined]
];

describe("buildMenuUrl", () => {
    it.each(rows)(
        "value %j, baseUrl %j, trailingSlash %j gives %j",
        (value, baseUrl, mode, expected) => {
            expect(buildMenuUrl(value, { baseUrl, trailingSlash: mode })).toBe(expected);
        }
    );
});
