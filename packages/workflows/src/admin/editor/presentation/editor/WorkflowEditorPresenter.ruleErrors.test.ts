// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { DomainErrorData } from "@webiny/feature/admin";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createListedUser } from "~/admin/editor/testing/routingStepFixtures.js";
import { createRoutingStep } from "~/admin/editor/testing/routingStepFixtures.js";
import { createStoredRule } from "~/admin/editor/testing/routingStepFixtures.js";

const failure = (data: DomainErrorData | null, message: string): DomainError => {
    return new DomainError({ code: "Workflows/Workflow/Validation", data, message });
};

const dirtySetup = async () => {
    const setup = createEditorPresenterSetup();
    setup.getWorkflow.execute.mockResolvedValue(
        Result.ok(
            createEditorWorkflow({
                steps: [
                    createRoutingStep([
                        createStoredRule({ id: "r-1", target: { type: "user", id: "user-1" } }),
                        createStoredRule({ id: "r-2", target: { type: "user", id: "user-2" } })
                    ])
                ]
            })
        )
    );
    setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
    setup.folderExists.execute.mockResolvedValue(Result.ok(true));
    // Both targets resolve and belong to the step's team, so client validation lets the save through.
    setup.listWorkflowUsers.execute.mockResolvedValue(
        Result.ok({
            users: [
                createListedUser("user-1", "Ada Lovelace"),
                createListedUser("user-2", "Grace Hopper")
            ],
            missingIds: []
        })
    );
    await setup.presenter.init(setup.params);
    setup.presenter.setName("Changed");
    return setup;
};

describe("WorkflowEditorPresenter: rule errors of a save (R303, Review Focus 3)", () => {
    it("marks the rule the server names by its id and shows the strip with its position", async () => {
        const { presenter, storeWorkflow, toasts } = await dirtySetup();
        storeWorkflow.execute.mockResolvedValue(
            Result.fail(
                failure(
                    {
                        stepId: "step-1",
                        field: "config.assignment.rules.target",
                        workflowId: null,
                        ruleId: "r-2"
                    },
                    "The target user is not a member of the step's teams."
                )
            )
        );

        await presenter.save();

        expect(presenter.getStepFieldErrors("step-1")).toEqual([
            {
                field: "config.assignment.rules.target",
                message: "The target user is not a member of the step's teams.",
                ruleId: "r-2"
            }
        ]);
        expect(presenter.vm.flow.steps[0].error).toBe(
            "Rule 2: The target user is not a member of the step's teams."
        );
        expect(presenter.vm.scrollRequest).toEqual({ stepId: "step-1", nonce: 1 });
        expect(toasts.error).toHaveBeenCalledWith("Could not save. Check the highlighted step.");
    });

    it("converts the index of a schema failure to the rule's id when it maps the error", async () => {
        const { presenter, storeWorkflow } = await dirtySetup();
        storeWorkflow.execute.mockResolvedValue(
            Result.fail(
                failure(
                    {
                        stepId: "step-1",
                        field: "config.assignment.rules.1.target.id",
                        workflowId: null
                    },
                    "Required."
                )
            )
        );

        await presenter.save();

        expect(presenter.getStepFieldErrors("step-1")).toEqual([
            { field: "config.assignment.rules.target.id", message: "Required.", ruleId: "r-2" }
        ]);
        expect(presenter.vm.flow.steps[0].error).toBe("Rule 2: Required.");
    });

    it("keeps an error that names no rule as it is, with a null rule id", async () => {
        const { presenter, storeWorkflow } = await dirtySetup();
        storeWorkflow.execute.mockResolvedValue(
            Result.fail(
                failure(
                    {
                        stepId: "step-1",
                        field: "config.assignment.rules.9.target.id",
                        workflowId: null
                    },
                    "Required."
                )
            )
        );

        await presenter.save();

        expect(presenter.getStepFieldErrors("step-1")).toEqual([
            { field: "config.assignment.rules.target.id", message: "Required.", ruleId: null }
        ]);
        expect(presenter.vm.flow.steps[0].error).toBe("Required.");
    });

    it("gives a field error that is not a rule error a null rule id", async () => {
        const { presenter, storeWorkflow } = await dirtySetup();
        storeWorkflow.execute.mockResolvedValue(
            Result.fail(
                failure(
                    { stepId: "step-1", field: "config.teams", workflowId: null },
                    "Step needs a team."
                )
            )
        );

        await presenter.save();

        expect(presenter.getStepFieldErrors("step-1")).toEqual([
            { field: "config.teams", message: "Step needs a team.", ruleId: null }
        ]);
    });

    it("keeps the error for the drawer when the step is opened, and clears it when the step is edited", async () => {
        const { presenter, storeWorkflow } = await dirtySetup();
        storeWorkflow.execute.mockResolvedValue(
            Result.fail(
                failure(
                    {
                        stepId: "step-1",
                        field: "config.assignment.rules.target",
                        workflowId: null,
                        ruleId: "r-1"
                    },
                    "The target team is not one of the step's reviewing teams."
                )
            )
        );
        await presenter.save();

        presenter.openStep("step-1");
        expect(presenter.vm.openStepId).toBe("step-1");
        expect(presenter.getStepFieldErrors("step-1")[0].ruleId).toBe("r-1");

        presenter.updateStep("step-1", { title: "Renamed" });

        expect(presenter.getStepFieldErrors("step-1")).toEqual([]);
        expect(presenter.vm.flow.steps[0].error).toBeNull();
    });

    it("gives a client validation error the same field and rule id (R304)", async () => {
        const setup = createEditorPresenterSetup();
        setup.getWorkflow.execute.mockResolvedValue(
            Result.ok(
                createEditorWorkflow({
                    steps: [
                        createRoutingStep([
                            createStoredRule({ id: "r-1", target: { type: "user", id: "user-1" } }),
                            createStoredRule({ id: "r-2", target: null })
                        ])
                    ]
                })
            )
        );
        setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
        setup.folderExists.execute.mockResolvedValue(Result.ok(true));
        setup.listWorkflowUsers.execute.mockResolvedValue(
            Result.ok({
                users: [createListedUser("user-1", "Ada Lovelace")],
                missingIds: []
            })
        );
        await setup.presenter.init(setup.params);
        setup.presenter.setName("Changed");

        await setup.presenter.save();

        expect(setup.presenter.getStepFieldErrors("step-1")).toContainEqual({
            field: "config.assignment.rules.target",
            message: "Choose who this rule assigns to.",
            ruleId: "r-2"
        });
        expect(setup.presenter.vm.flow.steps[0].error).toBe(
            "Rule 2: Choose who this rule assigns to."
        );
        expect(setup.storeWorkflow.execute).not.toHaveBeenCalled();
        expect(setup.toasts.error).toHaveBeenCalledWith("Fix the highlighted steps before saving.");
    });
});
