import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { MenuUrlSafety } from "~/api/contracts/MenuUrlSafety.js";

describe("MenuUrlSafety", () => {
    it.each([
        "https://webiny.com",
        "HTTP://X.Y",
        "mailto:a@b.c",
        "tel:+123",
        "/products",
        "//cdn.example.com/x",
        "#top",
        "?q=1",
        "  /padded  "
    ])("accepts %j", url => {
        expect(MenuUrlSafety.isSafe(url)).toBe(true);
    });

    it.each([
        "",
        "   ",
        "javascript:alert(1)",
        "JaVaScRiPt:alert(1)",
        " javascript:alert(1)",
        "java\tscript:alert(1)",
        "data:text/html,x",
        "vbscript:x",
        "ftp://x",
        "products/x",
        "/a\nb"
    ])("rejects %j", url => {
        expect(MenuUrlSafety.isSafe(url)).toBe(false);
    });
});
