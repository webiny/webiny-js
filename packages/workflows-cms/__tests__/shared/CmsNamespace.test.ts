import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

describe("CmsNamespace", () => {
    it("builds the namespace of a model id", () => {
        expect(CmsNamespace.fromModelId("article").toString()).toBe("cms.article");
    });

    it("parses a namespace into its model id", () => {
        expect(CmsNamespace.parse("cms.blog-post_2")?.modelId).toBe("blog-post_2");
    });

    it.each(["wb.page", "cms.", "cms", "cms.a.b", "cms.a b", "xcms.article", ""])(
        "parses %j to null",
        value => {
            expect(CmsNamespace.parse(value)).toBeNull();
        }
    );

    it("has no namespace for a private model", () => {
        expect(CmsNamespace.forModel({ modelId: "article", isPrivate: true })).toBeNull();
    });

    it("has a namespace for a public model", () => {
        expect(CmsNamespace.forModel({ modelId: "article" })?.toString()).toBe("cms.article");
        expect(CmsNamespace.forModel({ modelId: "article", isPrivate: false })?.toString()).toBe(
            "cms.article"
        );
    });
});
