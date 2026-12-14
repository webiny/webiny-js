// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowEditorGateway } from "~/admin/editor/gateway/abstractions.js";
import { WorkflowEditorRepository } from "~/admin/editor/repository/WorkflowEditorRepository.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createEditorWorkflowDto } from "~/admin/editor/testing/editorFixtures.js";
import { createFakeEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import type { FakeWorkflowEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import { GetWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetWorkflowUseCase } from "./GetWorkflowUseCase.js";

const createUseCase = (gateway: FakeWorkflowEditorGateway): UseCaseAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(WorkflowEditorGateway, gateway);
    container.register(WorkflowEditorRepository).inSingletonScope();
    container.register(GetWorkflowUseCase);
    return container.resolve(UseCaseAbstraction);
};

describe("GetWorkflowUseCase", () => {
    it("asks for the workflow of the app by id and maps it", async () => {
        const gateway = createFakeEditorGateway();
        const dto = createEditorWorkflowDto();
        gateway.getWorkflow.mockResolvedValue(dto);
        const expected = createEditorWorkflow();
        const useCase = createUseCase(gateway);

        const workflow = (await useCase.execute({ app: "wb", id: "workflow-1" })).value;

        expect(gateway.getWorkflow).toHaveBeenCalledWith({ app: "wb", id: "workflow-1" });
        expect(workflow).toEqual(expected);
    });

    it("keeps the savedOn string as the server sent it (D131)", async () => {
        const gateway = createFakeEditorGateway();
        const dto = createEditorWorkflowDto({ savedOn: "2026-10-18T09:15:30.123Z" });
        gateway.getWorkflow.mockResolvedValue(dto);
        const useCase = createUseCase(gateway);

        const workflow = (await useCase.execute({ app: "cms", id: "workflow-1" })).value;

        expect(workflow.savedOn).toBe("2026-10-18T09:15:30.123Z");
    });

    it("wraps the gateway's error in a DomainError", async () => {
        const gateway = createFakeEditorGateway();
        const failure = new GatewayError({
            message: "No workflow.",
            code: "Workflows/Workflow/NotFound",
            data: { id: "workflow-1" }
        });
        gateway.getWorkflow.mockRejectedValue(failure);
        const useCase = createUseCase(gateway);

        const failureFailure = (await useCase.execute({ app: "cms", id: "workflow-1" })).error;
        expect(failureFailure).toBeInstanceOf(DomainError);
        expect((failureFailure as DomainError).reason).toBe(failure);
    });
});
