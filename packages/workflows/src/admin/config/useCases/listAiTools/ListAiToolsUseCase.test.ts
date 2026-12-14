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
import { createAiTool } from "~/admin/editor/testing/editorFixtures.js";
import { createAiToolDto } from "~/admin/editor/testing/editorFixtures.js";
import { ListAiToolsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListAiToolsUseCase } from "./ListAiToolsUseCase.js";

describe("ListAiToolsUseCase", () => {
    let gateway: FakeWorkflowConfigGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeConfigGateway();
        const container = new Container();
        container.registerInstance(WorkflowConfigGateway, gateway);
        container.register(WorkflowConfigRepository).inSingletonScope();
        container.register(ListAiToolsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("asks for the AI tools only when called and maps them with changesContent (R275)", async () => {
        gateway.listAiTools.mockResolvedValue([createAiToolDto({ changesContent: true })]);

        expect(gateway.listAiTools).not.toHaveBeenCalled();

        const tools = (await useCase.execute()).value;

        expect(tools).toEqual([createAiTool({ changesContent: true })]);
        expect(gateway.listAiTools).toHaveBeenCalledTimes(1);
    });

    it("returns a server error of the gateway wrapped in a DomainError, with its code and data", async () => {
        const error = new GatewayError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized",
            data: { action: "use workflows" }
        });
        gateway.listAiTools.mockRejectedValue(error);

        const errorFailure = (await useCase.execute()).error;
        expect(errorFailure).toBeInstanceOf(DomainError);
        expect((errorFailure as DomainError).reason).toBe(error);
    });
});
