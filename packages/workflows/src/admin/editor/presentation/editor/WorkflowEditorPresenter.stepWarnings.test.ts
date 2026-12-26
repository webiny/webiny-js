// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { TEAMS_OFF_STEP_MESSAGE } from "~/admin/editor/model/teamsOffMessage.js";
import { createStepTypes } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowTeamSummary } from "~/admin/editor/testing/editorFixtures.js";
import { createRoutingStep } from "~/admin/editor/testing/routingStepFixtures.js";
import { createStoredRule } from "~/admin/editor/testing/routingStepFixtures.js";

describe("WorkflowEditorPresenter: step warnings for the drawer", () => {
    it("returns the step's warnings and its rule warning lines", async () => {
        const setup = createEditorPresenterSetup();
        setup.getWorkflow.execute.mockResolvedValue(
            Result.ok(
                createEditorWorkflow({
                    steps: [
                        createRoutingStep([
                            createStoredRule({ id: "r-1", target: { type: "user", id: "user-1" } })
                        ])
                    ]
                })
            )
        );
        setup.listWorkflowTeams.execute.mockResolvedValue(
            Result.ok({
                teams: [
                    createWorkflowTeamSummary({ id: "team-1", name: "Editors", memberCount: 0 })
                ],
                missingIds: []
            })
        );
        setup.listWorkflowUsers.execute.mockResolvedValue(
            Result.ok({ users: [], missingIds: ["user-1"] })
        );
        setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
        setup.folderExists.execute.mockResolvedValue(Result.ok(true));

        await setup.presenter.init(setup.params);

        expect(setup.presenter.getStepWarnings("step-1")).toEqual([
            { text: "Rule 1: The assigned user was deleted.", severity: "error", ruleId: "r-1" },
            { text: "Editors has no members.", severity: "warning" }
        ]);
    });

    it("is empty for a step that is not in the draft", async () => {
        const setup = createEditorPresenterSetup();
        await setup.presenter.init(setup.params);

        expect(setup.presenter.getStepWarnings("missing")).toEqual([]);
    });

    it("tells a saved People step that teams are off", async () => {
        const setup = createEditorPresenterSetup();
        setup.listStepTypes.execute.mockResolvedValue(
            Result.ok(
                createStepTypes().map(item => {
                    if (item.type === "review") {
                        return {
                            ...item,
                            available: false,
                            unavailableReason: "Teams are not enabled."
                        };
                    }
                    return item;
                })
            )
        );

        await setup.presenter.init(setup.params);

        expect(setup.presenter.getStepWarnings("step-1")).toContainEqual({
            text: TEAMS_OFF_STEP_MESSAGE,
            severity: "warning"
        });
    });
});
