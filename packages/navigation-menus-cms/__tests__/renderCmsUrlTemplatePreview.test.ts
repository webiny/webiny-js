import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { renderCmsUrlTemplatePreview } from "~/api/domain/renderCmsUrlTemplatePreview.js";

describe("renderCmsUrlTemplatePreview", () => {
    it("should report an unsafe rendered url", () => {
        const result = renderCmsUrlTemplatePreview("javascript:{x}", { x: "a" }, []);
        expect(result.reason).toBe("unsafeUrl");
        expect(result.url).toBeUndefined();
    });

    it("should render a safe url", () => {
        const result = renderCmsUrlTemplatePreview("/p/{x}", { x: "a" }, []);
        expect(result.url).toBe("/p/a");
    });
});
