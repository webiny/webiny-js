import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/settings/domain/types.js";
import { WorkflowSettingsGateway } from "~/settings/gateway/abstractions.js";
import type { WorkflowSettingsDto } from "~/settings/gateway/dto.js";
import { WorkflowSettingsRepository } from "~/settings/repository/WorkflowSettingsRepository.js";
import { createFakeWorkflowSettingsGateway } from "~/settings/testing/fakeWorkflowSettingsGateway.js";
import type { FakeWorkflowSettingsGateway } from "~/settings/testing/fakeWorkflowSettingsGateway.js";
import { createExclusion } from "~/settings/testing/settingsFixtures.js";
import { UpdateWorkflowSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateWorkflowSettingsUseCase } from "./UpdateWorkflowSettingsUseCase.js";

const SAVED: WorkflowSettings = {
    exclusions: [createExclusion({ userId: "user-1", reason: "On leave" })],
    publishingOverrides: []
};

describe("UpdateWorkflowSettingsUseCase (R317, R318, A108)", () => {
    let gateway: FakeWorkflowSettingsGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeWorkflowSettingsGateway();
        const container = new Container();
        container.registerInstance(WorkflowSettingsGateway, gateway);
        container.register(WorkflowSettingsRepository).inSingletonScope();
        container.register(UpdateWorkflowSettingsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("sends exactly the given list, nulls kept, and returns the saved record mapped (R318, A108)", async () => {
        const settings: WorkflowSettingsUpdate = {
            exclusions: [
                createExclusion({ userId: "user-1", reason: "On leave" }),
                createExclusion({ userId: "user-2", endsOn: "2020-01-01T00:00:00.000Z" })
            ]
        };
        const saved: WorkflowSettingsDto = {
            exclusions: [
                { userId: "user-1", reason: "On leave", endsOn: null },
                { userId: "user-2", reason: null, endsOn: "2020-01-01T00:00:00.000Z" }
            ]
        };
        gateway.updateSettings.mockResolvedValue(saved);

        const result = (await useCase.execute(settings)).value;

        expect(gateway.updateSettings).toHaveBeenCalledTimes(1);
        expect(gateway.updateSettings).toHaveBeenCalledWith({
            exclusions: [
                { userId: "user-1", reason: "On leave", endsOn: null },
                { userId: "user-2", reason: null, endsOn: "2020-01-01T00:00:00.000Z" }
            ]
        });
        expect(gateway.getSettings).not.toHaveBeenCalled();
        expect(result).toEqual({ ...settings, publishingOverrides: [] });
        expect(result).not.toBe(settings);
    });

    it("sends an empty list as an empty list", async () => {
        gateway.updateSettings.mockResolvedValue({ exclusions: [] });

        const result = (await useCase.execute({ exclusions: [] })).value;

        expect(gateway.updateSettings).toHaveBeenCalledWith({ exclusions: [] });
        expect(result).toEqual({ exclusions: [], publishingOverrides: [] });
    });

    it("returns a validation error of a save with its code, message and data", async () => {
        const error = new GatewayError({
            message: "This user is already in the list. Edit it instead.",
            code: "Workflows/Settings/Validation",
            data: { userId: "user-1" }
        });
        gateway.updateSettings.mockRejectedValue(error);

        const result = await useCase.execute(SAVED);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Settings/Validation")).toBe(true);
        expect(result.error).toMatchObject({
            message: "This user is already in the list. Edit it instead.",
            data: { userId: "user-1" }
        });
    });

    it("returns a failure without an answer as the failed Result", async () => {
        const failure = new GatewayError({ message: "Network down." });
        gateway.updateSettings.mockRejectedValue(failure);

        const failureFailure = (await useCase.execute(SAVED)).error;
        expect(failureFailure).toBeInstanceOf(DomainError);
        expect((failureFailure as DomainError).reason).toBe(failure);
    });

    it("sends only publishingOverrides when only they are given, and maps them back", async () => {
        gateway.updateSettings.mockResolvedValue({
            exclusions: [],
            publishingOverrides: [{ userId: "user-1", app: "cms", targets: ["*"] }]
        });

        const result = (
            await useCase.execute({
                publishingOverrides: [{ userId: "user-1", app: "cms", targets: ["*"] }]
            })
        ).value;

        expect(gateway.updateSettings).toHaveBeenCalledWith({
            publishingOverrides: [{ userId: "user-1", app: "cms", targets: ["*"] }]
        });
        expect(result.publishingOverrides).toEqual([
            { userId: "user-1", app: "cms", targets: ["*"] }
        ]);
    });
});
