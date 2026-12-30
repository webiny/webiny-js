import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { SettingContextInput } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { CmsCascadeKeys } from "./CmsCascadeKeys.js";

const input = (patch: Partial<SettingContextInput>): SettingContextInput => ({
    settingKey: "cms.entryUrlTemplate",
    level: "global",
    language: null,
    node: null,
    ...patch
});

const node = (data: Record<string, unknown>): SettingContextInput["node"] => ({
    id: "n1",
    type: "cmsEntry",
    data,
    extensions: {},
    children: []
});

describe("CmsCascadeKeys", () => {
    it("ranks the model's template before the default at node level", () => {
        expect(
            CmsCascadeKeys.from(
                input({ level: "node", node: node({ modelId: "article" }) })
            ).toList()
        ).toEqual(["cms.models.article.entryUrlTemplate", "cms.entryUrlTemplate"]);
        expect(
            CmsCascadeKeys.from(
                input({
                    settingKey: "cms.modelUrlTemplate",
                    level: "node",
                    node: node({ modelId: "article" })
                })
            ).toList()
        ).toEqual(["cms.models.article.modelUrlTemplate", "cms.modelUrlTemplate"]);
    });

    it("keeps the default alone at node level without a model", () => {
        expect(CmsCascadeKeys.from(input({ level: "node", node: node({}) })).toList()).toEqual([
            "cms.entryUrlTemplate"
        ]);
    });

    it("ranks a per-model key before its default at any level", () => {
        expect(
            CmsCascadeKeys.from(
                input({
                    settingKey: "cms.models.article.entryUrlTemplate",
                    level: "language",
                    language: "de"
                })
            ).toList()
        ).toEqual(["cms.models.article.entryUrlTemplate", "cms.entryUrlTemplate"]);
    });

    it("keeps a default key off a node alone", () => {
        expect(CmsCascadeKeys.from(input({})).toList()).toEqual(["cms.entryUrlTemplate"]);
    });
});
