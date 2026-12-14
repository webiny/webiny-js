// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowConfigGateway } from "~/admin/config/gateway/abstractions.js";
import { WorkflowConfigRepository } from "~/admin/config/repository/WorkflowConfigRepository.js";
import { createFakeConfigGateway } from "~/admin/config/testing/fakeWorkflowConfigGateway.js";
import type { FakeWorkflowConfigGateway } from "~/admin/config/testing/fakeWorkflowConfigGateway.js";
import { createAiModel } from "~/admin/editor/testing/editorFixtures.js";
import { ListAiModelsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListAiModelsUseCase } from "./ListAiModelsUseCase.js";

describe("ListAiModelsUseCase", () => {
    let gateway: FakeWorkflowConfigGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeConfigGateway();
        const container = new Container();
        container.registerInstance(WorkflowConfigGateway, gateway);
        container.register(WorkflowConfigRepository).inSingletonScope();
        container.register(ListAiModelsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("asks the gateway for the AI models once and returns them as they are (R275)", async () => {
        gateway.listAiModels.mockResolvedValue([createAiModel()]);

        const models = (await useCase.execute()).value;

        expect(models).toEqual([createAiModel()]);
        expect(gateway.listAiModels).toHaveBeenCalledTimes(1);
    });

    it("returns an empty list as an empty list", async () => {
        gateway.listAiModels.mockResolvedValue([]);

        expect((await useCase.execute()).value).toEqual([]);
    });

    it("returns a server error of the gateway wrapped in a DomainError, with its code and data", async () => {
        const error = new GatewayError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized",
            data: { action: "use workflows" }
        });
        gateway.listAiModels.mockRejectedValue(error);

        const errorFailure = (await useCase.execute()).error;
        expect(errorFailure).toBeInstanceOf(DomainError);
        expect((errorFailure as DomainError).reason).toBe(error);
    });
});
