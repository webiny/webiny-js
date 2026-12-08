import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { matchesPublishingOverride } from "~/domain/settings/matchesPublishingOverride.js";

describe("matchesPublishingOverride", () => {
    it.each([
        ["exact target", "cms", ["article"], "cms.article", true],
        ["wildcard in the app", "cms", ["*"], "cms.product", true],
        ["wildcard in another app", "cms", ["*"], "wb.page", false],
        ["another app", "wb", ["page"], "cms.page", false],
        ["another target", "cms", ["product"], "cms.article", false],
        ["target prefix", "cms", ["art"], "cms.article", false],
        ["app prefix with wildcard", "cm", ["*"], "cms.article", false]
    ])("%s", (_name, app, targets, namespace, expected) => {
        expect(matchesPublishingOverride({ userId: "u1", app, targets }, namespace)).toBe(expected);
    });
});
