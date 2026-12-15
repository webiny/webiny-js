// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createAiStep } from "~/admin/editor/testing/draftFixtures.js";
import { createAutomationStep } from "~/admin/editor/testing/draftFixtures.js";
import { createWebhookAutomation } from "~/admin/editor/testing/draftFixtures.js";
import { createRoutingStep } from "~/admin/editor/testing/routingStepFixtures.js";
import { createStoredRule } from "~/admin/editor/testing/routingStepFixtures.js";
import { RuleReferenceIds } from "./RuleReferenceIds.js";

const FOLDER = { id: "f1", type: "cms:article", includeDescendants: false };

describe("RuleReferenceIds.collect (R298)", () => {
    it("collects the distinct users, teams and folders of every People step in rule order", () => {
        const first = createRoutingStep([
            createStoredRule({
                id: "r1",
                requesterUserId: "user-1",
                requesterTeamId: "team-8",
                folder: FOLDER,
                target: { type: "user", id: "user-2" }
            }),
            createStoredRule({
                id: "r2",
                requesterUserId: "user-1",
                folder: FOLDER,
                target: { type: "team", id: "team-9" }
            })
        ]);
        const second = createRoutingStep(
            [
                createStoredRule({
                    id: "r3",
                    folder: { id: "f2", type: "wb:page", includeDescendants: true },
                    target: { type: "user", id: "user-3" }
                })
            ],
            ["team-1"],
            "step-9"
        );

        const ids = RuleReferenceIds.collect([first, second], true, []);

        expect(ids.userIds).toEqual(["user-1", "user-2", "user-3"]);
        expect(ids.teamIds).toEqual(["team-8", "team-9"]);
        expect(ids.folders).toEqual([
            { id: "f1", type: "cms:article" },
            { id: "f2", type: "wb:page" }
        ]);
    });

    it("ignores steps that are not People steps and rules without conditions or target", () => {
        const people = createRoutingStep([createStoredRule({ id: "r1", target: null })]);

        const ids = RuleReferenceIds.collect([people, createAiStep()], true, []);

        expect(ids).toEqual({ userIds: [], teamIds: [], folders: [] });
    });

    it("collects the users of the ui user settings of Automation steps, also while teams are off", () => {
        const definition = createWebhookAutomation({
            settingsSchema: {
                type: "object",
                properties: {
                    owner: { type: "string", ui: "user" },
                    url: { type: "string" }
                }
            }
        });
        const step = createAutomationStep({
            config: {
                automationId: "send-webhook",
                settings: { owner: "user-5", url: "https://example.com/hook" }
            }
        });
        const other = createAutomationStep({
            id: "step-8",
            config: { automationId: "gone", settings: { owner: "user-6" } }
        });

        const on = RuleReferenceIds.collect([step, other], true, [definition]);
        const off = RuleReferenceIds.collect([step], false, [definition]);

        expect(on).toEqual({ userIds: ["user-5"], teamIds: [], folders: [] });
        expect(off.userIds).toEqual(["user-5"]);
    });

    it("collects nothing while the review step type is unavailable (teams off, R290)", () => {
        const people = createRoutingStep([
            createStoredRule({ id: "r1", requesterUserId: "user-1", folder: FOLDER })
        ]);

        expect(RuleReferenceIds.collect([people], false, [])).toEqual({
            userIds: [],
            teamIds: [],
            folders: []
        });
    });
});
