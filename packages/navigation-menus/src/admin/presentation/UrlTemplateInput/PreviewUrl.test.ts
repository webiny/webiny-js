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
    { baseUrl: "https://a.b//", path: "//blog/x", expected: "https://a.b/blog/x" },
    { baseUrl: null, path: "/blog/x", expected: "/blog/x" },
    { baseUrl: "", path: "/blog/x", expected: "/blog/x" }
];

describe("PreviewUrl", () => {
    it.each(CASES)("joins $baseUrl and $path", ({ baseUrl, path, expected }) => {
        expect(PreviewUrl.from(baseUrl, path).text()).toBe(expected);
    });
});
