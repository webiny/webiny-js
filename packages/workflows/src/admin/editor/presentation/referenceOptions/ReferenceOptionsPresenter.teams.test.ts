// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { createAutomationStep } from "~/admin/editor/testing/draftFixtures.js";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createAutomationDefinition } from "~/admin/editor/testing/editorFixtures.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowTeamSummary } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRow } from "~/admin/editor/testing/editorFixtures.js";

describe("ReferenceOptionsPresenter: team names of the open workflow (R268, Review Focus 9)", () => {
    it("resolves the distinct team ids of every People step with one listTeams call", async () => {
        const { presenter, params, getWorkflow, listWorkflowTeams } = createEditorPresenterSetup();
        getWorkflow.execute.mockResolvedValue(
            Result.ok(
                createEditorWorkflow({
                    steps: [
                        createReviewStep({
                            id: "a",
                            config: { teams: ["team-1", "team-2"], assignment: null }
                        }),
                        createReviewStep({
                            id: "b",
                            config: { teams: ["team-2"], assignment: null }
                        })
                    ]
                })
            )
        );

        await presenter.init(params);

        expect(listWorkflowTeams.execute).toHaveBeenCalledTimes(1);
        expect(listWorkflowTeams.execute).toHaveBeenCalledWith({
            search: null,
            ids: ["team-1", "team-2"],
            limit: null
        });
        expect(presenter.vm.optionsBanner).toBeNull();
    });

    it("also resolves the team a ui team setting of an automation step holds (R284)", async () => {
        const { presenter, params, getWorkflow, listAutomationDefinitions, listWorkflowTeams } =
            createEditorPresenterSetup();
        listAutomationDefinitions.execute.mockResolvedValue(
            Result.ok([
                createAutomationDefinition({
                    id: "notify-team",
                    models: ["*"],
                    settingsSchema: {
                        type: "object",
                        properties: { owner: { type: "string", ui: "team" } }
                    }
                })
            ])
        );
        getWorkflow.execute.mockResolvedValue(
            Result.ok(
                createEditorWorkflow({
                    steps: [
                        createAutomationStep({
                            config: { automationId: "notify-team", settings: { owner: "team-7" } }
                        })
                    ]
                })
            )
        );

        await presenter.init(params);

        expect(listWorkflowTeams.execute).toHaveBeenCalledWith({
            search: null,
            ids: ["team-7"],
            limit: null
        });
    });

    it("does not call listTeams for a workflow without People steps", async () => {
        const { presenter, params, getWorkflow, listWorkflowTeams } = createEditorPresenterSetup();
        getWorkflow.execute.mockResolvedValue(Result.ok(createEditorWorkflow({ steps: [] })));

        await presenter.init(params);

        expect(listWorkflowTeams.execute).not.toHaveBeenCalled();
    });

    it("does not look known teams up again on Try again", async () => {
        const { presenter, params, listWorkflowTeams } = createEditorPresenterSetup();
        await presenter.init(params);
        expect(listWorkflowTeams.execute).toHaveBeenCalledTimes(1);
        listWorkflowTeams.execute.mockClear();

        await presenter.retryOptions();

        expect(listWorkflowTeams.execute).not.toHaveBeenCalled();
    });

    it("asks for at most 200 ids, the server's cap", async () => {
        const { presenter, params, getWorkflow, listWorkflowTeams } = createEditorPresenterSetup();
        const teams = Array.from({ length: 250 }, (_, index) => `team-${index}`);
        getWorkflow.execute.mockResolvedValue(
            Result.ok(
                createEditorWorkflow({
                    steps: [createReviewStep({ config: { teams, assignment: null } })]
                })
            )
        );

        await presenter.init(params);

        const request = listWorkflowTeams.execute.mock.calls[0][0];
        expect(request.ids).toHaveLength(200);
        expect(request.ids?.[0]).toBe("team-0");
    });

    it("shows the options banner when the lookup fails, and Try again looks the teams up again", async () => {
        const { presenter, params, listWorkflowTeams } = createEditorPresenterSetup();
        listWorkflowTeams.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );

        await presenter.init(params);

        expect(presenter.vm.optionsBanner).toEqual({ message: "Could not load the step options." });

        listWorkflowTeams.execute.mockResolvedValueOnce(
            Result.ok({
                teams: [createWorkflowTeamSummary({ id: "team-1", name: "Editors" })],
                missingIds: []
            })
        );
        await presenter.retryOptions();

        expect(listWorkflowTeams.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.optionsBanner).toBeNull();
    });

    it("clears the banner of a failed lookup when another workflow needs none", async () => {
        const { presenter, params, listWorkflowModels, listWorkflowTeams } =
            createEditorPresenterSetup();
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(
                createWorkflowModelPage({
                    rows: [
                        createWorkflowModelRow({ modelId: "article", name: "Article" }),
                        createWorkflowModelRow({
                            model: "cms.blog",
                            modelId: "blog",
                            name: "Blog",
                            workflow: null
                        })
                    ]
                })
            )
        );
        listWorkflowTeams.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );
        await presenter.init(params);
        expect(presenter.vm.optionsBanner).not.toBeNull();

        await presenter.selectModel("blog");

        expect(presenter.vm.optionsBanner).toBeNull();
    });
});
