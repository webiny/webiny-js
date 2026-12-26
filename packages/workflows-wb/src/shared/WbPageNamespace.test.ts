import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WbPageNamespace } from "./WbPageNamespace.js";

describe("WbPageNamespace.assert", () => {
    it("accepts the Website Builder page namespace", () => {
        expect(() => WbPageNamespace.assert("wb.page")).not.toThrow();
    });

    it("rejects any other namespace", () => {
        expect(() => WbPageNamespace.assert("cms.article")).toThrow(
            'Invalid app name: "cms.article".'
        );
    });
});
