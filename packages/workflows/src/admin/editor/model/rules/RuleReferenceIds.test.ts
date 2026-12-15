// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import { createAutomationDefinition } from "~/admin/editor/testing/editorFixtures.js";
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

const NOTIFY_TEAM = createAutomationDefinition({
    id: "notify-team",
    models: ["*"],
    settingsSchema: {
        type: "object",
        properties: { owner: { type: "string", ui: "team" }, note: { type: "string" } }
    }
});

describe("RuleReferenceIds.collectTeamIds", () => {
    it("lists the distinct team ids of the People steps in order", () => {
        const steps = [
            createReviewStep({
                id: "a",
                config: { teams: ["team-2", "team-1"], assignment: null }
            }),
            createReviewStep({ id: "b", config: { teams: ["team-1", "team-3"], assignment: null } })
        ];

        expect(RuleReferenceIds.collectTeamIds(steps, [])).toEqual(["team-2", "team-1", "team-3"]);
    });

    it("ignores AI steps and automation steps without a team setting", () => {
        expect(
            RuleReferenceIds.collectTeamIds([createAutomationStep(), createAiStep()], [])
        ).toEqual([]);
    });

    it("adds the team id a ui team setting of an automation step holds (R284)", () => {
        const steps = [
            createReviewStep({ config: { teams: ["team-1"], assignment: null } }),
            createAutomationStep({
                config: {
                    automationId: "notify-team",
                    settings: { owner: "team-2", note: "team-9" }
                }
            })
        ];

        expect(RuleReferenceIds.collectTeamIds(steps, [NOTIFY_TEAM])).toEqual(["team-1", "team-2"]);
    });

    it("skips an empty team setting and an automation the list does not offer", () => {
        const steps = [
            createAutomationStep({
                config: { automationId: "notify-team", settings: { owner: "" } }
            }),
            createAutomationStep({
                config: { automationId: "gone", settings: { owner: "team-2" } }
            })
        ];

        expect(RuleReferenceIds.collectTeamIds(steps, [NOTIFY_TEAM])).toEqual([]);
    });

    it("is empty for no steps and for a step without teams", () => {
        expect(RuleReferenceIds.collectTeamIds([], [])).toEqual([]);
        expect(RuleReferenceIds.collectTeamIds([createReviewStep({ config: {} })], [])).toEqual([]);
    });
});
