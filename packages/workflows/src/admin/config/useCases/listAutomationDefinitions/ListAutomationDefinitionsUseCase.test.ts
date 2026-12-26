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
import { createAutomationDefinitionDto } from "~/admin/editor/testing/editorFixtures.js";
import { ListAutomationDefinitionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListAutomationDefinitionsUseCase } from "./ListAutomationDefinitionsUseCase.js";

describe("ListAutomationDefinitionsUseCase", () => {
    let gateway: FakeWorkflowConfigGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeConfigGateway();
        const container = new Container();
        container.registerInstance(WorkflowConfigGateway, gateway);
        container.register(WorkflowConfigRepository).inSingletonScope();
        container.register(ListAutomationDefinitionsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("lists the automation definitions and narrows the settings schema", async () => {
        const settingsSchema = { type: "object", properties: { timeout: { type: "number" } } };
        gateway.listAutomationDefinitions.mockResolvedValue([
            createAutomationDefinitionDto({ id: "automation-1", settingsSchema }),
            createAutomationDefinitionDto({ id: "automation-2", settingsSchema: null })
        ]);

        const definitions = (await useCase.execute()).value;

        expect(gateway.listAutomationDefinitions).toHaveBeenCalledTimes(1);
        expect(definitions.map(definition => definition.id)).toEqual([
            "automation-1",
            "automation-2"
        ]);
        expect(definitions[0].settingsSchema).toBe(settingsSchema);
        expect(definitions[1].settingsSchema).toBeNull();
    });

    it("returns a server error of the gateway wrapped in a DomainError, with its code and data", async () => {
        const error = new GatewayError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized",
            data: { action: "use workflows" }
        });
        gateway.listAutomationDefinitions.mockRejectedValue(error);

        const errorFailure = (await useCase.execute()).error;
        expect(errorFailure).toBeInstanceOf(DomainError);
        expect((errorFailure as DomainError).reason).toBe(error);
    });
});
