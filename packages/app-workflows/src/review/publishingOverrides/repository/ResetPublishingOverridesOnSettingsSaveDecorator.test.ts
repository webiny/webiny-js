import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { UpdateWorkflowSettingsUseCase } from "~/settings/useCases/updateWorkflowSettings/abstractions.js";
import { PublishingOverridesGateway } from "../gateway/abstractions.js";
import { PublishingOverridesRepositoryFeature } from "./feature.js";
import { PublishingOverridesRepository } from "./abstractions.js";

describe("ResetPublishingOverridesOnSettingsSaveDecorator", () => {
    const list = vi.fn();
    const save = vi.fn();
    let container: Container;

    beforeEach(() => {
        list.mockReset();
        save.mockReset();
        container = new Container();
        PublishingOverridesRepositoryFeature.register(container);
        container.registerInstance(PublishingOverridesGateway, { list });
        container.registerInstance(UpdateWorkflowSettingsUseCase, { execute: save });
    });

    it("reloads the own rows after a settings save succeeds", async () => {
        list.mockResolvedValue([]);
        save.mockResolvedValue(Result.ok({ exclusions: [], publishingOverrides: [] }));
        const repository = container.resolve(PublishingOverridesRepository);
        await repository.load();

        await container.resolve(UpdateWorkflowSettingsUseCase).execute({ publishingOverrides: [] });
        await repository.load();

        expect(list).toHaveBeenCalledTimes(2);
    });

    it("keeps the loaded rows when the settings save fails", async () => {
        list.mockResolvedValue([]);
        const failure = new DomainError({ message: "no" });
        save.mockResolvedValue(Result.fail(failure));
        const repository = container.resolve(PublishingOverridesRepository);
        await repository.load();

        const result = await container
            .resolve(UpdateWorkflowSettingsUseCase)
            .execute({ publishingOverrides: [] });
        expect(result.error).toBe(failure);
        await repository.load();

        expect(list).toHaveBeenCalledTimes(1);
    });
});
