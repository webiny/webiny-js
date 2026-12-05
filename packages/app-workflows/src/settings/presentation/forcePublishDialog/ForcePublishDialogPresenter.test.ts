import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Container } from "@webiny/di";
import { createFakeEditorToasts } from "~/editor/testing/fakeWorkflowEditorToasts.js";
import { WorkflowEditorToasts } from "~/editor/toasts/abstractions.js";
import { createFakeListWorkflowUsersUseCase } from "~/config/testing/fakeListWorkflowUsersUseCase.js";
import type { FakeListWorkflowUsersUseCase } from "~/config/testing/fakeListWorkflowUsersUseCase.js";
import { ListWorkflowUsersUseCase } from "~/config/useCases/listWorkflowUsers/abstractions.js";
import { createFakeUpdateWorkflowSettingsUseCase } from "~/settings/testing/fakeUpdateWorkflowSettingsUseCase.js";
import type { FakeUpdateWorkflowSettingsUseCase } from "~/settings/testing/fakeUpdateWorkflowSettingsUseCase.js";
import { createFakeForcePublishApp } from "~/settings/testing/forcePublishFixtures.js";
import { createFakeForcePublishSource } from "~/settings/testing/forcePublishFixtures.js";
import { createOverride } from "~/settings/testing/forcePublishFixtures.js";
import { createUserSummary } from "~/settings/testing/forcePublishFixtures.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import { UpdateWorkflowSettingsUseCase } from "~/settings/useCases/updateWorkflowSettings/abstractions.js";
import { ForcePublishDialogPresenter } from "./abstractions.js";
import { ForcePublishDialogPresenterFeature } from "./feature.js";

interface DialogSetup {
    presenter: ForcePublishDialogPresenter.Interface;
    updateWorkflowSettings: FakeUpdateWorkflowSettingsUseCase;
    listWorkflowUsers: FakeListWorkflowUsersUseCase;
}

const createSetup = (): DialogSetup => {
    const updateWorkflowSettings = createFakeUpdateWorkflowSettingsUseCase();
    const listWorkflowUsers = createFakeListWorkflowUsersUseCase();
    listWorkflowUsers.execute.mockResolvedValue(
        Result.ok({
            users: [createUserSummary("u1", "Ana Anić"), createUserSummary("u2", "Ben Babić")],
            missingIds: []
        })
    );
    const container = new Container();
    container.registerInstance(UpdateWorkflowSettingsUseCase, updateWorkflowSettings);
    container.registerInstance(ListWorkflowUsersUseCase, listWorkflowUsers);
    container.registerInstance(WorkflowEditorToasts, createFakeEditorToasts());
    ForcePublishDialogPresenterFeature.register(container);
    const presenter = container.resolve(ForcePublishDialogPresenter);
    return { presenter, updateWorkflowSettings, listWorkflowUsers };
};

const APPS = [
    createFakeForcePublishApp("cms", "Headless CMS"),
    createFakeForcePublishApp("wb", "Website Builder")
];

// Resolves the user search that `openAdd` starts.
const flush = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
};

describe("ForcePublishDialogPresenter", () => {
    let setup: DialogSetup;

    beforeEach(() => {
        setup = createSetup();
    });

    it("dialog offers only registered apps and refuses a second row for the same user and app", async () => {
        const existing = createOverride({ userId: "u1", app: "cms", targets: ["article"] });
        const source = createFakeForcePublishSource({ overrides: [existing], apps: APPS });
        setup.presenter.init({ source });
        setup.presenter.openAdd();
        await flush();

        expect(setup.presenter.vm.title).toBe("Add user to force publish");
        expect(setup.presenter.vm.app.options).toEqual([
            { id: "cms", label: "Headless CMS" },
            { id: "wb", label: "Website Builder" }
        ]);

        setup.presenter.setApp("legacy");
        expect(setup.presenter.vm.app.value).toBeNull();

        setup.presenter.setUser("u1");
        setup.presenter.setApp("cms");
        setup.presenter.setTargets(["product"]);
        expect(setup.presenter.vm.app.error).toBe(
            "This user can already force publish in this app."
        );

        await setup.presenter.submit();

        expect(setup.updateWorkflowSettings.execute).not.toHaveBeenCalled();
        expect(source.closeDialog).not.toHaveBeenCalled();

        // The same user in another app is fine.
        setup.presenter.setApp("wb");
        setup.presenter.setTargets(["page"]);
        expect(setup.presenter.vm.app.error).toBeNull();
    });

    it("dialog saves the whole list as { publishingOverrides } and requires targets", async () => {
        const existing = createOverride({ userId: "u1", app: "cms", targets: ["article"] });
        const source = createFakeForcePublishSource({ overrides: [existing], apps: APPS });
        setup.presenter.init({ source });
        setup.presenter.openAdd();
        await flush();
        setup.presenter.setUser("u2");
        setup.presenter.setApp("cms");

        await setup.presenter.submit();

        expect(setup.updateWorkflowSettings.execute).not.toHaveBeenCalled();
        expect(setup.presenter.vm.targets.error).toBe("Choose at least one target.");

        setup.presenter.setTargets(["*"]);
        await setup.presenter.submit();

        expect(setup.updateWorkflowSettings.execute).toHaveBeenCalledTimes(1);
        expect(setup.updateWorkflowSettings.execute).toHaveBeenCalledWith({
            publishingOverrides: [existing, { userId: "u2", app: "cms", targets: ["*"] }]
        });
        expect(source.applySaved).toHaveBeenCalledTimes(1);
        expect(source.applySaved.mock.calls[0][0].user?.id).toBe("u2");
        expect(source.closeDialog).toHaveBeenCalledTimes(1);
    });

    it("a saved add closes the dialog and shows no duplicate error against the updated list", async () => {
        const overrides: WorkflowPublishingOverride[] = [];
        const source = createFakeForcePublishSource({ overrides, apps: APPS });
        // The page replaces its list with the saved one before the dialog closes.
        source.getOverrides.mockImplementation(() => overrides);
        source.applySaved.mockImplementation(({ settings }) => {
            overrides.push(...settings.publishingOverrides);
        });
        setup.updateWorkflowSettings.execute.mockImplementation(async params => {
            return Result.ok({
                exclusions: [],
                publishingOverrides: params.publishingOverrides ?? []
            });
        });
        setup.presenter.init({ source });
        setup.presenter.openAdd();
        await flush();
        setup.presenter.setUser("u1");
        setup.presenter.setApp("wb");
        setup.presenter.setTargets(["page"]);

        await setup.presenter.submit();

        expect(source.closeDialog).toHaveBeenCalledTimes(1);
        expect(setup.presenter.vm.app.error).toBeNull();

        // A second click before the dialog unmounts does nothing.
        await setup.presenter.submit();

        expect(setup.updateWorkflowSettings.execute).toHaveBeenCalledTimes(1);
        expect(source.closeDialog).toHaveBeenCalledTimes(1);
        expect(setup.presenter.vm.app.error).toBeNull();
    });

    it("requires a user and an app", async () => {
        const source = createFakeForcePublishSource({ apps: APPS });
        setup.presenter.init({ source });
        setup.presenter.openAdd();
        await flush();

        await setup.presenter.submit();

        expect(setup.presenter.vm.user.error).toBe("Choose a user.");
        expect(setup.presenter.vm.app.error).toBe("Choose an app.");
        expect(setup.updateWorkflowSettings.execute).not.toHaveBeenCalled();
    });

    it("dialog edit mode changes only the row's targets; user and app are fixed", async () => {
        const row = createOverride({ userId: "u1", app: "cms", targets: ["article"] });
        const other = createOverride({ userId: "u2", app: "cms", targets: ["product"] });
        const source = createFakeForcePublishSource({ overrides: [row, other], apps: APPS });
        setup.presenter.init({ source });
        setup.presenter.openEdit(row);

        expect(setup.presenter.vm.user.locked).toBe(true);
        expect(setup.presenter.vm.app.locked).toBe(true);
        expect(setup.presenter.vm.app.value).toBe("cms");
        expect(setup.presenter.vm.targets.value).toEqual(["article"]);

        setup.presenter.setUser("u2");
        setup.presenter.setApp("wb");
        expect(setup.presenter.vm.user.value).toBe("u1");
        expect(setup.presenter.vm.app.value).toBe("cms");

        setup.presenter.setTargets(["*"]);
        await setup.presenter.submit();

        expect(setup.updateWorkflowSettings.execute).toHaveBeenCalledWith({
            publishingOverrides: [{ userId: "u1", app: "cms", targets: ["*"] }, other]
        });
    });

    it("keeps the dialog open with an alert when the save fails", async () => {
        const source = createFakeForcePublishSource({ apps: APPS });
        setup.presenter.init({ source });
        setup.presenter.openAdd();
        await flush();
        setup.presenter.setUser("u1");
        setup.presenter.setApp("cms");
        setup.presenter.setTargets(["*"]);
        setup.updateWorkflowSettings.execute.mockResolvedValueOnce(
            Result.fail(new GatewayError({ message: "down" }))
        );

        await setup.presenter.submit();

        expect(setup.presenter.vm.alert).not.toBeNull();
        expect(setup.presenter.vm.saving).toBe(false);
        expect(source.closeDialog).not.toHaveBeenCalled();
    });
});
