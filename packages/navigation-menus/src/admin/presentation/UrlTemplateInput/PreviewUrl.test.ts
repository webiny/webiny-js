import { describe, expect, it } from "vitest";
import { PreviewUrl } from "./PreviewUrl.js";

interface ICase {
    baseUrl: string | null;
    path: string;
    expected: string;
}

const CASES: ICase[] = [
    { baseUrl: "https://a.b", path: "/blog/x", expected: "https://a.b/blog/x" },
    { baseUrl: "https://a.b/", path: "/blog/x", expected: "https://a.b/blog/x" },
    { baseUrl: "https://a.b", path: "blog/x", expected: "https://a.b/blog/x" },
    { baseUrl: "https://a.b//", path: "blog/x", expected: "https://a.b/blog/x" },
    { baseUrl: null, path: "/blog/x", expected: "/blog/x" },
    { baseUrl: "", path: "/blog/x", expected: "/blog/x" },
    { baseUrl: "https://a.b", path: "https://c.d/x", expected: "https://c.d/x" },
    { baseUrl: "https://a.b", path: "http://c.d/x", expected: "http://c.d/x" },
    { baseUrl: "https://a.b", path: "//c.d/x", expected: "//c.d/x" },
    { baseUrl: "https://a.b", path: "mailto:x@c.d", expected: "mailto:x@c.d" },
    { baseUrl: "https://a.b", path: "tel:123", expected: "tel:123" },
    { baseUrl: "https://a.b", path: "#top", expected: "#top" },
    { baseUrl: "https://a.b", path: "?q=1", expected: "?q=1" }
];

describe("PreviewUrl", () => {
    it.each(CASES)("joins $baseUrl and $path", ({ baseUrl, path, expected }) => {
        expect(PreviewUrl.from(baseUrl, path).text()).toBe(expected);
    });
});
