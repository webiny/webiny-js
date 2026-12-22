import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { buildMapToLanguageFailure } from "~tests/helpers/buildNodeTypes.js";
import { buildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { testPageTitles } from "~tests/helpers/buildNodeTypes.js";
import { MenuLanguageMapper } from "~/api/features/MenuLanguageMapper/abstractions.js";

const node = (id: string, type: string, data: Record<string, unknown>): NavigationMenuNode => ({
    id,
    type,
    title: id,
    data,
    extensions: {},
    children: []
});

const getMapper = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
        }
    }).handle();
    return container.resolve(MenuLanguageMapper);
};

describe("MenuLanguageMapper", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        testPageTranslations["page-2"] = { de: "page-2-de" };
    });

    it("maps all nodes of a type in one call and gives null to a missing translation", async () => {
        testPageTitles["page-1-de"] = "Seite eins";
        const mapper = await getMapper();
        const result = await mapper.execute(
            [
                node("n1", "testPage", { pageId: "page-1" }),
                node("n2", "testPage", { pageId: "page-2" }),
                node("n3", "testPage", { pageId: "page-3" })
            ],
            "de"
        );
        expect(result.isOk()).toBe(true);
        expect(buildNodeTypeCalls.mapToLanguage["testPage"]).toEqual([["n1", "n2", "n3"]]);
        expect(result.value).toEqual(
            new Map([
                ["n1", { data: { pageId: "page-1-de" }, title: "Seite eins" }],
                ["n2", { data: { pageId: "page-2-de" } }],
                ["n3", null]
            ])
        );
    });

    it("keeps the data of group, non language aware and unknown types without a call", async () => {
        const mapper = await getMapper();
        const result = await mapper.execute(
            [
                node("g1", "group", {}),
                node("l1", "testLink", { url: "/a" }),
                node("u1", "unknownType", { x: 1 })
            ],
            "de"
        );
        expect(result.isOk()).toBe(true);
        expect(buildNodeTypeCalls.mapToLanguage).toEqual({});
        expect(result.value).toEqual(
            new Map([
                ["g1", { data: {} }],
                ["l1", { data: { url: "/a" } }],
                ["u1", { data: { x: 1 } }]
            ])
        );
    });

    it("makes no call for an empty list", async () => {
        const mapper = await getMapper();
        const result = await mapper.execute([], "de");
        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(new Map());
        expect(buildNodeTypeCalls.mapToLanguage).toEqual({});
    });

    it("fails when a type throws", async () => {
        buildMapToLanguageFailure.enabled = true;
        const mapper = await getMapper();
        const result = await mapper.execute([node("n1", "testPage", { pageId: "page-1" })], "de");
        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain("Page translations read failed.");
    });
});
