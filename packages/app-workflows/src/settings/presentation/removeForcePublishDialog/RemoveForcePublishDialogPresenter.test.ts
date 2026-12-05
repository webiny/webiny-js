import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Container } from "@webiny/di";
import { createFakeEditorToasts } from "~/editor/testing/fakeWorkflowEditorToasts.js";
import { WorkflowEditorToasts } from "~/editor/toasts/abstractions.js";
import { createFakeUpdateWorkflowSettingsUseCase } from "~/settings/testing/fakeUpdateWorkflowSettingsUseCase.js";
import { createFakeForcePublishApp } from "~/settings/testing/forcePublishFixtures.js";
import { createFakeForcePublishSource } from "~/settings/testing/forcePublishFixtures.js";
import { createOverride } from "~/settings/testing/forcePublishFixtures.js";
import { UpdateWorkflowSettingsUseCase } from "~/settings/useCases/updateWorkflowSettings/abstractions.js";
import { RemoveForcePublishDialogPresenter } from "./abstractions.js";
import { RemoveForcePublishDialogPresenterFeature } from "./feature.js";

const createSetup = () => {
    const updateWorkflowSettings = createFakeUpdateWorkflowSettingsUseCase();
    const container = new Container();
    container.registerInstance(UpdateWorkflowSettingsUseCase, updateWorkflowSettings);
    container.registerInstance(WorkflowEditorToasts, createFakeEditorToasts());
    RemoveForcePublishDialogPresenterFeature.register(container);
    const presenter = container.resolve(RemoveForcePublishDialogPresenter);
    return { presenter, updateWorkflowSettings };
};

describe("RemoveForcePublishDialogPresenter", () => {
    it("remove dialog saves the list without the row", async () => {
        const { presenter, updateWorkflowSettings } = createSetup();
        const keep = createOverride({ userId: "u1", app: "wb", targets: ["page"] });
        const other = createOverride({ userId: "u2", app: "cms", targets: ["*"] });
        const source = createFakeForcePublishSource({
            overrides: [createOverride({ userId: "u1", app: "cms" }), keep, other],
            apps: [createFakeForcePublishApp("cms", "Headless CMS")]
        });
        presenter.init({ source, userId: "u1", app: "cms" });

        await presenter.confirm();

        expect(updateWorkflowSettings.execute).toHaveBeenCalledWith({
            publishingOverrides: [keep, other]
        });
        expect(source.applySaved).toHaveBeenCalledTimes(1);
        expect(source.closeDialog).toHaveBeenCalledTimes(1);
    });

    it("names the app by its label, or by its raw id when it is not registered", () => {
        const { presenter } = createSetup();
        const source = createFakeForcePublishSource({
            overrides: [createOverride({ userId: "u1", app: "legacy" })],
            apps: []
        });

        presenter.init({ source, userId: "u1", app: "legacy" });

        expect(presenter.vm.title).toBe("Remove force publish?");
        expect(presenter.vm.body).toContain("legacy");
    });

    it("keeps the dialog open with an alert when the save fails", async () => {
        const { presenter, updateWorkflowSettings } = createSetup();
        const source = createFakeForcePublishSource({ overrides: [createOverride()] });
        presenter.init({ source, userId: "user-1", app: "cms" });
        updateWorkflowSettings.execute.mockResolvedValueOnce(
            Result.fail(new GatewayError({ message: "down" }))
        );

        await presenter.confirm();

        expect(presenter.vm.alert).not.toBeNull();
        expect(presenter.vm.removing).toBe(false);
        expect(source.closeDialog).not.toHaveBeenCalled();
    });
});
