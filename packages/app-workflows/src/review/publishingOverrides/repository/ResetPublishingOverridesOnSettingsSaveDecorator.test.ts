import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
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
        save.mockResolvedValue({ exclusions: [], publishingOverrides: [] });
        const repository = container.resolve(PublishingOverridesRepository);
        await repository.load();

        await container.resolve(UpdateWorkflowSettingsUseCase).execute({ publishingOverrides: [] });
        await repository.load();

        expect(list).toHaveBeenCalledTimes(2);
    });

    it("keeps the loaded rows when the settings save fails", async () => {
        list.mockResolvedValue([]);
        save.mockRejectedValue(new Error("no"));
        const repository = container.resolve(PublishingOverridesRepository);
        await repository.load();

        await expect(
            container.resolve(UpdateWorkflowSettingsUseCase).execute({ publishingOverrides: [] })
        ).rejects.toThrow("no");
        await repository.load();

        expect(list).toHaveBeenCalledTimes(1);
    });
});
