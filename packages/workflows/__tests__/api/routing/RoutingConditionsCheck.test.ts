import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RoutingConditionsCheck } from "~/api/domain/routing/RoutingConditionsCheck.js";
import type { RoutingRuleConditions } from "~/api/domain/workflow/types.js";
import type { RoutingRuleFacts } from "~/api/domain/routing/types.js";

const FACTS: RoutingRuleFacts = {
    requesterId: "user-requester",
    requesterTeamIds: ["team-authors"],
    modelId: "article",
    folder: { id: "folder-child", type: "cms:article" },
    folderChainIds: ["folder-child", "folder-parent", "folder-root"]
};

const folder = (id: string, includeDescendants: boolean, type = "cms:article") => {
    return { id, type, includeDescendants };
};

describe("RoutingConditionsCheck.failed", () => {
    it("names nothing for a rule without conditions and for conditions that hold", () => {
        expect(RoutingConditionsCheck.of({}).failed(FACTS)).toEqual([]);
        expect(
            RoutingConditionsCheck.of({
                requesterUserId: "user-requester",
                requesterTeamId: "team-authors",
                folder: folder("folder-parent", true)
            }).failed(FACTS)
        ).toEqual([]);
    });

    it("names the requester, the requester's team and the folder, in that order", () => {
        expect(RoutingConditionsCheck.of({ requesterUserId: "user-other" }).failed(FACTS)).toEqual([
            "requesterUser"
        ]);
        expect(RoutingConditionsCheck.of({ requesterTeamId: "team-other" }).failed(FACTS)).toEqual([
            "requesterTeam"
        ]);
        expect(
            RoutingConditionsCheck.of({ folder: folder("folder-other", true) }).failed(FACTS)
        ).toEqual(["folder"]);
        expect(
            RoutingConditionsCheck.of({
                folder: folder("folder-other", true),
                requesterTeamId: "team-other",
                requesterUserId: "user-other"
            }).failed(FACTS)
        ).toEqual(["requesterUser", "requesterTeam", "folder"]);
    });

    it("fails a folder condition for a target in the root and for a folder of another type", () => {
        expect(
            RoutingConditionsCheck.of({ folder: folder("folder-child", false) }).failed({
                ...FACTS,
                folder: null
            })
        ).toEqual(["folder"]);
        expect(
            RoutingConditionsCheck.of({ folder: folder("folder-child", false, "cms:blog") }).failed(
                FACTS
            )
        ).toEqual(["folder"]);
    });

    it("matches the target folder itself and, with subfolders, its ancestors", () => {
        expect(
            RoutingConditionsCheck.of({ folder: folder("folder-child", false) }).failed(FACTS)
        ).toEqual([]);
        expect(
            RoutingConditionsCheck.of({ folder: folder("folder-parent", false) }).failed(FACTS)
        ).toEqual(["folder"]);
        expect(
            RoutingConditionsCheck.of({ folder: folder("folder-parent", true) }).failed(FACTS)
        ).toEqual([]);
    });

    it("names nothing for a failed model id, which only fails the rule", () => {
        const conditions: RoutingRuleConditions = { modelId: "page" };

        expect(RoutingConditionsCheck.of(conditions).failed(FACTS)).toEqual([]);
        expect(RoutingConditionsCheck.of(conditions).matches(FACTS)).toBe(false);
    });

    it("agrees with the matcher: a rule matches exactly when no condition failed and the model holds", () => {
        const cases: RoutingRuleConditions[] = [
            {},
            { requesterUserId: "user-requester" },
            { requesterUserId: "user-other" },
            { requesterTeamId: "team-other" },
            { folder: folder("folder-parent", true) },
            { folder: folder("folder-parent", false) },
            { folder: folder("folder-child", false, "cms:blog") },
            {
                requesterUserId: "user-requester",
                requesterTeamId: "team-authors",
                modelId: "article"
            }
        ];

        for (const conditions of cases) {
            const failed = RoutingConditionsCheck.of(conditions).failed(FACTS);
            const modelHolds = !conditions.modelId || conditions.modelId === FACTS.modelId;
            expect(RoutingConditionsCheck.of(conditions).matches(FACTS)).toBe(
                failed.length === 0 && modelHolds
            );
        }
    });
});

describe("RoutingConditionsCheck.matches", () => {
    it("matches a rule without conditions", () => {
        expect(RoutingConditionsCheck.of({}).matches(FACTS)).toBe(true);
    });

    it("matches the requester, the requester's team and the model id", () => {
        expect(
            RoutingConditionsCheck.of({ requesterUserId: "user-requester" }).matches(FACTS)
        ).toBe(true);
        expect(RoutingConditionsCheck.of({ requesterUserId: "user-other" }).matches(FACTS)).toBe(
            false
        );
        expect(RoutingConditionsCheck.of({ requesterTeamId: "team-authors" }).matches(FACTS)).toBe(
            true
        );
        expect(RoutingConditionsCheck.of({ requesterTeamId: "team-other" }).matches(FACTS)).toBe(
            false
        );
        expect(RoutingConditionsCheck.of({ modelId: "article" }).matches(FACTS)).toBe(true);
        expect(RoutingConditionsCheck.of({ modelId: "page" }).matches(FACTS)).toBe(false);
    });

    it("matches no model id condition when no app knows the review's model", () => {
        expect(
            RoutingConditionsCheck.of({ modelId: "article" }).matches({ ...FACTS, modelId: null })
        ).toBe(false);
        expect(RoutingConditionsCheck.of({}).matches({ ...FACTS, modelId: null })).toBe(true);
    });

    it("needs every condition to match", () => {
        expect(
            RoutingConditionsCheck.of({
                requesterUserId: "user-requester",
                modelId: "page"
            }).matches(FACTS)
        ).toBe(false);
    });

    it("matches a folder exactly, or with its descendants through the chain", () => {
        const parent = { id: "folder-parent", type: "cms:article" };

        expect(
            RoutingConditionsCheck.of({ folder: { ...parent, includeDescendants: false } }).matches(
                FACTS
            )
        ).toBe(false);
        expect(
            RoutingConditionsCheck.of({ folder: { ...parent, includeDescendants: true } }).matches(
                FACTS
            )
        ).toBe(true);
        expect(
            RoutingConditionsCheck.of({
                folder: { id: "folder-child", type: "cms:article", includeDescendants: false }
            }).matches(FACTS)
        ).toBe(true);
        expect(
            RoutingConditionsCheck.of({
                folder: { id: "folder-child", type: "cms:article", includeDescendants: true }
            }).matches({ ...FACTS, folderChainIds: [] })
        ).toBe(true);
    });

    it("needs the same folder type, and never matches a target in the root", () => {
        const folder = { id: "folder-parent", type: "wb:page", includeDescendants: true };

        expect(RoutingConditionsCheck.of({ folder }).matches(FACTS)).toBe(false);
        expect(
            RoutingConditionsCheck.of({ folder: { ...folder, type: "cms:article" } }).matches({
                ...FACTS,
                folder: null,
                folderChainIds: []
            })
        ).toBe(false);
    });
});
