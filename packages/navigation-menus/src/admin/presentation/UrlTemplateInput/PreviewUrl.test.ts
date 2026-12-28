import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import { PreviewUrl } from "./PreviewUrl.js";

interface ICase {
    name: string;
    baseUrl: string | null;
    path: string;
    trailingSlash: TrailingSlashMode | null;
    expected: string;
}

const CASES: ICase[] = [
    {
        name: "joins",
        baseUrl: "https://a.b",
        path: "/blog/x",
        trailingSlash: null,
        expected: "https://a.b/blog/x"
    },
    {
        name: "joins a base slash",
        baseUrl: "https://a.b/",
        path: "/blog/x",
        trailingSlash: null,
        expected: "https://a.b/blog/x"
    },
    {
        name: "joins a bare path",
        baseUrl: "https://a.b",
        path: "blog/x",
        trailingSlash: null,
        expected: "https://a.b/blog/x"
    },
    {
        name: "joins base slashes",
        baseUrl: "https://a.b//",
        path: "blog/x",
        trailingSlash: null,
        expected: "https://a.b/blog/x"
    },
    {
        name: "no base url",
        baseUrl: null,
        path: "/blog/x",
        trailingSlash: null,
        expected: "/blog/x"
    },
    {
        name: "an empty base url",
        baseUrl: "",
        path: "blog/x",
        trailingSlash: null,
        expected: "/blog/x"
    },
    {
        name: "adds a slash",
        baseUrl: "https://a.b",
        path: "/blog/x",
        trailingSlash: "add",
        expected: "https://a.b/blog/x/"
    },
    {
        name: "adds a slash without a base url",
        baseUrl: null,
        path: "blog/x",
        trailingSlash: "add",
        expected: "/blog/x/"
    },
    {
        name: "keeps an added slash",
        baseUrl: "https://a.b",
        path: "/blog/x/",
        trailingSlash: "add",
        expected: "https://a.b/blog/x/"
    },
    {
        name: "removes a slash",
        baseUrl: "https://a.b",
        path: "/blog/x/",
        trailingSlash: "remove",
        expected: "https://a.b/blog/x"
    },
    {
        name: "keeps the relative root",
        baseUrl: null,
        path: "/",
        trailingSlash: "remove",
        expected: "/"
    },
    {
        name: "leaves a slash",
        baseUrl: "https://a.b",
        path: "/blog/x/",
        trailingSlash: "leave",
        expected: "https://a.b/blog/x/"
    },
    {
        name: "leaves no slash",
        baseUrl: "https://a.b",
        path: "/blog/x",
        trailingSlash: "leave",
        expected: "https://a.b/blog/x"
    },
    {
        name: "a file segment with add",
        baseUrl: "https://a.b",
        path: "/files/a.pdf",
        trailingSlash: "add",
        expected: "https://a.b/files/a.pdf"
    },
    {
        name: "a query suffix with add",
        baseUrl: "https://a.b",
        path: "/blog/x?q=1",
        trailingSlash: "add",
        expected: "https://a.b/blog/x/?q=1"
    },
    {
        name: "a hash suffix with remove",
        baseUrl: "https://a.b",
        path: "/blog/x/#x",
        trailingSlash: "remove",
        expected: "https://a.b/blog/x#x"
    },
    {
        name: "an absolute url",
        baseUrl: "https://a.b",
        path: "https://c.d/x",
        trailingSlash: "add",
        expected: "https://c.d/x"
    },
    {
        name: "a protocol-relative url",
        baseUrl: "https://a.b",
        path: "//c.d/x",
        trailingSlash: "add",
        expected: "//c.d/x"
    },
    {
        name: "a mailto",
        baseUrl: "https://a.b",
        path: "mailto:x@c.d",
        trailingSlash: "add",
        expected: "mailto:x@c.d"
    },
    {
        name: "a tel",
        baseUrl: "https://a.b",
        path: "tel:123",
        trailingSlash: "add",
        expected: "tel:123"
    },
    {
        name: "a hash only",
        baseUrl: "https://a.b",
        path: "#top",
        trailingSlash: "add",
        expected: "#top"
    },
    {
        name: "a query only",
        baseUrl: "https://a.b",
        path: "?q=1",
        trailingSlash: "add",
        expected: "?q=1"
    }
];

describe("PreviewUrl", () => {
    it.each(CASES)("$name", ({ baseUrl, path, trailingSlash, expected }) => {
        expect(PreviewUrl.from(baseUrl, path, trailingSlash).text()).toBe(expected);
    });
});
