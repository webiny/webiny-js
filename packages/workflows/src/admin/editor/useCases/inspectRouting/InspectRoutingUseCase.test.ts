// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowEditorGateway } from "~/admin/editor/gateway/abstractions.js";
import { WorkflowEditorRepository } from "~/admin/editor/repository/WorkflowEditorRepository.js";
import type { RoutingTraceEntry } from "~/admin/editor/domain/types.js";
import type { RoutingTraceEntryDto } from "~/admin/editor/gateway/dto.js";
import { createRoutingInspection } from "~/admin/editor/testing/editorFixtures.js";
import { createRoutingInspectionDto } from "~/admin/editor/testing/editorFixtures.js";
import { createFakeEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import type { FakeWorkflowEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import { InspectRoutingUseCase as UseCaseAbstraction } from "./abstractions.js";
import { InspectRoutingUseCase } from "./InspectRoutingUseCase.js";

const params: UseCaseAbstraction.Params = {
    app: "cms",
    stepConfig: {
        teams: ["team-1"],
        assignment: { strategy: "none", allowManualPick: false, rules: [] }
    },
    requesterId: "user-1",
    folderId: "folder-1",
    modelId: "article"
};

const dtoTrace: RoutingTraceEntryDto[] = [
    { ruleId: "rule-1", outcome: "notMatched", reason: null, failedConditions: ["folder"] },
    { ruleId: "rule-2", outcome: "notEvaluated", reason: null, failedConditions: [] }
];

const trace: RoutingTraceEntry[] = [
    { ruleId: "rule-1", outcome: "notMatched", reason: null, failedConditions: ["folder"] },
    { ruleId: "rule-2", outcome: "notEvaluated", reason: null, failedConditions: [] }
];

const createUseCase = (gateway: FakeWorkflowEditorGateway): UseCaseAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(WorkflowEditorGateway, gateway);
    container.register(WorkflowEditorRepository).inSingletonScope();
    container.register(InspectRoutingUseCase);
    return container.resolve(UseCaseAbstraction);
};

describe("InspectRoutingUseCase", () => {
    it("passes the params untouched and maps the inspection", async () => {
        const gateway = createFakeEditorGateway();
        const dto = createRoutingInspectionDto({
            narrowedTeamId: "team-2",
            candidateIds: ["user-3", "user-4"],
            candidateCount: 5,
            trace: dtoTrace
        });
        gateway.inspectRouting.mockResolvedValue(dto);
        const expected = createRoutingInspection({
            narrowedTeamId: "team-2",
            candidateIds: ["user-3", "user-4"],
            candidateCount: 5,
            trace
        });
        const useCase = createUseCase(gateway);

        const inspection = (await useCase.execute(params)).value;

        expect(gateway.inspectRouting.mock.calls[0][0]).toBe(params);
        expect(inspection).toEqual(expected);
    });

    it("passes a rule validation error on in a DomainError, with its code and data", async () => {
        const gateway = createFakeEditorGateway();
        const failure = new GatewayError({
            message: "The target team is not one of the step's reviewing teams.",
            code: "Workflows/Workflow/ValidationError",
            data: { stepId: "step-1", ruleId: "rule-1" }
        });
        gateway.inspectRouting.mockRejectedValue(failure);
        const useCase = createUseCase(gateway);

        const failureFailure = (await useCase.execute(params)).error;
        expect(failureFailure).toBeInstanceOf(DomainError);
        expect((failureFailure as DomainError).reason).toBe(failure);
    });
});
