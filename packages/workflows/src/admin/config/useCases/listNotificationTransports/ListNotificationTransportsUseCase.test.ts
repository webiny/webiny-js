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
import { createNotificationTransport } from "~/admin/editor/testing/editorFixtures.js";
import { ListNotificationTransportsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListNotificationTransportsUseCase } from "./ListNotificationTransportsUseCase.js";

describe("ListNotificationTransportsUseCase", () => {
    let gateway: FakeWorkflowConfigGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeConfigGateway();
        const container = new Container();
        container.registerInstance(WorkflowConfigGateway, gateway);
        container.register(WorkflowConfigRepository).inSingletonScope();
        container.register(ListNotificationTransportsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("lists the notification transports as they are", async () => {
        const transports = [
            createNotificationTransport(),
            createNotificationTransport({ id: "slack", title: "Slack", description: "Posts." })
        ];
        gateway.listNotificationTransports.mockResolvedValue(transports);

        const result = (await useCase.execute()).value;

        expect(gateway.listNotificationTransports).toHaveBeenCalledTimes(1);
        expect(result).toEqual(transports);
    });

    it("returns a server error of the gateway wrapped in a DomainError, with its code and data", async () => {
        const error = new GatewayError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized",
            data: { action: "use workflows" }
        });
        gateway.listNotificationTransports.mockRejectedValue(error);

        const errorFailure = (await useCase.execute()).error;
        expect(errorFailure).toBeInstanceOf(DomainError);
        expect((errorFailure as DomainError).reason).toBe(error);
    });
});
