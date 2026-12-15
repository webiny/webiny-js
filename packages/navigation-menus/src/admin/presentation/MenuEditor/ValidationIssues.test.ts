import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { GatewayValidationIssue } from "./ValidationIssues.js";
import { ValidationIssues } from "./ValidationIssues.js";

const issue = (path: string, message: string, nodeId?: string): GatewayValidationIssue => {
    const result: GatewayValidationIssue = { path, code: "invalid", message };
    if (nodeId) {
        result.nodeId = nodeId;
    }
    return result;
};

describe("ValidationIssues.map", () => {
    it("maps the menu title and settings issues to the menu bucket", () => {
        const mapped = ValidationIssues.map([
            issue("title", "The menu needs a title."),
            issue("title", "A second title message."),
            issue("settings.baseUrl", "Base URL is invalid."),
            issue("settings.baseUrl", "A second base URL message."),
            issue("settings.cms.models.article.entryUrlTemplate", "Template is invalid.")
        ]);

        expect(mapped.menu).toEqual({
            title: "The menu needs a title.",
            settings: {
                baseUrl: "Base URL is invalid.",
                "cms.models.article.entryUrlTemplate": "Template is invalid."
            }
        });
        expect(mapped.general).toEqual([]);
        expect(mapped.byNode).toEqual({});
    });

    it("keeps a settings issue without a key and other paths general", () => {
        const mapped = ValidationIssues.map([
            issue("settings", "Settings are invalid."),
            issue("tree", "Too many nodes.")
        ]);

        expect(mapped.menu).toEqual({ title: null, settings: {} });
        expect(mapped.general).toEqual(["Settings are invalid.", "Too many nodes."]);
    });

    it("maps a node override issue to the node's overrides by override key", () => {
        const mapped = ValidationIssues.map([
            issue("nodes.n1.overrides.entryUrlTemplate", "Template is invalid."),
            issue("nodes.n1.overrides.entryUrlTemplate", "A second message.", "n1"),
            issue("nodes.n1.title", "Title is required.", "n1")
        ]);

        expect(mapped.byNode).toEqual({
            n1: {
                title: "Title is required.",
                data: {},
                extensions: {},
                overrides: { entryUrlTemplate: "Template is invalid." },
                other: []
            }
        });
        expect(mapped.menu).toEqual({ title: null, settings: {} });
    });

    it("keeps an overrides issue without a key on the node's other issues", () => {
        const mapped = ValidationIssues.map([
            issue("nodes.n1.overrides", "Overrides are invalid.")
        ]);

        expect(mapped.byNode.n1.other).toEqual(["Overrides are invalid."]);
        expect(mapped.byNode.n1.overrides).toEqual({});
    });
});
