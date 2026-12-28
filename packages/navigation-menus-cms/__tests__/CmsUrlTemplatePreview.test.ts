import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CmsUrlTemplatePreview } from "~/api/domain/CmsUrlTemplatePreview.js";

describe("CmsUrlTemplatePreview", () => {
    it("should report an unsafe rendered url", () => {
        const result = CmsUrlTemplatePreview.render("javascript:{x}", { x: "a" }, []);
        expect(result.reason).toBe("unsafeUrl");
        expect(result.url).toBeUndefined();
    });

    it("should render a safe url", () => {
        const result = CmsUrlTemplatePreview.render("/p/{x}", { x: "a" }, []);
        expect(result.url).toBe("/p/a");
    });
});
