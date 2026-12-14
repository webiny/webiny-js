import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { SettingContextInput } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { CmsPreviewContext } from "./CmsPreviewContext.js";

const input = (patch: Partial<SettingContextInput>): SettingContextInput => ({
    settingKey: "cms.entryUrlTemplate",
    level: "global",
    language: null,
    node: null,
    ...patch
});

const node = (type: string, data: Record<string, unknown>): SettingContextInput["node"] => ({
    id: "n1",
    type,
    data,
    extensions: {},
    children: []
});

describe("CmsPreviewContext", () => {
    it("gives a per-model key its model and, when the level has one, its language", () => {
        expect(
            CmsPreviewContext.from(
                input({ settingKey: "cms.models.article.entryUrlTemplate" })
            ).toContext()
        ).toEqual({ modelId: "article" });
        expect(
            CmsPreviewContext.from(
                input({
                    settingKey: "cms.models.article.modelUrlTemplate",
                    level: "language",
                    language: "de"
                })
            ).toContext()
        ).toEqual({ modelId: "article", language: "de" });
    });

    it("gives a default key no context outside a node", () => {
        expect(CmsPreviewContext.from(input({})).toContext()).toBeNull();
        expect(
            CmsPreviewContext.from(input({ level: "language", language: "de" })).toContext()
        ).toBeNull();
    });

    it("gives a default key at node level the node's model, entry and language", () => {
        expect(
            CmsPreviewContext.from(
                input({
                    level: "node",
                    language: "de",
                    node: node("cmsEntry", { modelId: "article", entryId: "e1" })
                })
            ).toContext()
        ).toEqual({ modelId: "article", entryId: "e1", language: "de" });
    });

    it("leaves the entry out for a node that is not a cmsEntry", () => {
        expect(
            CmsPreviewContext.from(
                input({
                    settingKey: "cms.modelUrlTemplate",
                    level: "node",
                    node: node("cmsModel", { modelId: "article", entryId: "e1" })
                })
            ).toContext()
        ).toEqual({ modelId: "article" });
    });

    it("gives no context while the node has no model", () => {
        expect(
            CmsPreviewContext.from(input({ level: "node", node: node("cmsEntry", {}) })).toContext()
        ).toBeNull();
    });
});
