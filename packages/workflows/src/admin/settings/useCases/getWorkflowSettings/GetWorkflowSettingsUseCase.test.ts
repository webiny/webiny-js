// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowSettingsGateway } from "~/admin/settings/gateway/abstractions.js";
import type { WorkflowExclusionDto } from "~/admin/settings/gateway/dto.js";
import type { WorkflowSettingsDto } from "~/admin/settings/gateway/dto.js";
import { WorkflowSettingsRepository } from "~/admin/settings/repository/WorkflowSettingsRepository.js";
import { createFakeWorkflowSettingsGateway } from "~/admin/settings/testing/fakeWorkflowSettingsGateway.js";
import type { FakeWorkflowSettingsGateway } from "~/admin/settings/testing/fakeWorkflowSettingsGateway.js";
import { GetWorkflowSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetWorkflowSettingsUseCase } from "./GetWorkflowSettingsUseCase.js";

describe("GetWorkflowSettingsUseCase (R317, R351)", () => {
    let gateway: FakeWorkflowSettingsGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeWorkflowSettingsGateway();
        const container = new Container();
        container.registerInstance(WorkflowSettingsGateway, gateway);
        container.register(WorkflowSettingsRepository).inSingletonScope();
        container.register(GetWorkflowSettingsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("always reads the settings with the expired entries (R317)", async () => {
        gateway.getSettings.mockResolvedValue({ exclusions: [] });

        await useCase.execute();

        expect(gateway.getSettings).toHaveBeenCalledTimes(1);
        expect(gateway.getSettings).toHaveBeenCalledWith({ includeExpired: true });
        expect(gateway.updateSettings).not.toHaveBeenCalled();
    });

    it("maps the read settings, expired entries and absent values included, in the server's order", async () => {
        const withoutReason: WorkflowExclusionDto = {
            userId: "user-2",
            reason: null,
            endsOn: null
        };
        Reflect.deleteProperty(withoutReason, "reason");
        const dto: WorkflowSettingsDto = {
            exclusions: [
                { userId: "user-3", reason: "Old", endsOn: "2020-01-01T00:00:00.000Z" },
                withoutReason
            ]
        };
        gateway.getSettings.mockResolvedValue(dto);

        const settings = (await useCase.execute()).value;

        expect(settings).toEqual({
            exclusions: [
                { userId: "user-3", reason: "Old", endsOn: "2020-01-01T00:00:00.000Z" },
                { userId: "user-2", reason: null, endsOn: null }
            ]
        });
    });

    it("returns the gateway's GatewayError wrapped in a DomainError as the failed Result", async () => {
        const error = new GatewayError({
            message: "You are not allowed to view the workflow settings.",
            code: "Workflows/Workflow/NotAuthorized",
            data: { action: "view the workflow settings" }
        });
        gateway.getSettings.mockRejectedValue(error);

        const errorFailure = (await useCase.execute()).error;
        expect(errorFailure).toBeInstanceOf(DomainError);
        expect((errorFailure as DomainError).reason).toBe(error);
    });

    it("returns a failure without an answer as the failed Result", async () => {
        const failure = new GatewayError({ message: "Network down." });
        gateway.getSettings.mockRejectedValue(failure);

        const failureFailure = (await useCase.execute()).error;
        expect(failureFailure).toBeInstanceOf(DomainError);
        expect((failureFailure as DomainError).reason).toBe(failure);
    });
});
