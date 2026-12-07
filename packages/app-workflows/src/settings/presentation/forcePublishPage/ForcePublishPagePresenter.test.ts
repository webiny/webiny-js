import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { createFakeListWorkflowUsersUseCase } from "~/config/testing/fakeListWorkflowUsersUseCase.js";
import { ListWorkflowUsersUseCase } from "~/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import { ForcePublishApp } from "~/settings/apps/abstractions.js";
import { createFakeForcePublishApp } from "~/settings/testing/forcePublishFixtures.js";
import { createOverride } from "~/settings/testing/forcePublishFixtures.js";
import { createUserSummary } from "~/settings/testing/forcePublishFixtures.js";
import { GetWorkflowSettingsUseCase } from "~/settings/useCases/getWorkflowSettings/abstractions.js";
import { ForcePublishPagePresenter } from "./abstractions.js";
import { ForcePublishPagePresenterFeature } from "./feature.js";

const createSetup = (overrides: WorkflowPublishingOverride[], withApps = true) => {
    const getWorkflowSettings = {
        execute: vi
            .fn()
            .mockResolvedValue(Result.ok({ exclusions: [], publishingOverrides: overrides }))
    };
    const listWorkflowUsers = createFakeListWorkflowUsersUseCase();
    listWorkflowUsers.execute.mockResolvedValue(
        Result.ok({
            users: [createUserSummary("u1", "Ana Anić")],
            missingIds: []
        })
    );

    const container = new Container();
    container.registerInstance(GetWorkflowSettingsUseCase, getWorkflowSettings);
    container.registerInstance(ListWorkflowUsersUseCase, listWorkflowUsers);
    if (withApps) {
        container.registerInstance(
            ForcePublishApp,
            createFakeForcePublishApp("cms", "Headless CMS")
        );
        container.registerInstance(
            ForcePublishApp,
            createFakeForcePublishApp("wb", "Website Builder")
        );
    }
    ForcePublishPagePresenterFeature.register(container);
    const presenter = container.resolve(ForcePublishPagePresenter);
    return { presenter, getWorkflowSettings, listWorkflowUsers };
};

describe("ForcePublishPagePresenter", () => {
    it("page lists rows with user name, app label and describeTargets", async () => {
        const { presenter } = createSetup([
            createOverride({ userId: "u1", app: "cms", targets: ["article", "product"] }),
            createOverride({ userId: "u1", app: "wb", targets: ["page"] })
        ]);

        await presenter.init({ canManage: true });

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.rows.map(row => [row.label, row.appLabel, row.targetsLabel])).toEqual([
            ["Ana Anić", "Headless CMS", "Headless CMS: article, product"],
            ["Ana Anić", "Website Builder", "Website Builder: page"]
        ]);
        expect(presenter.vm.rows.every(row => row.editable)).toBe(true);
    });

    it("page lists a row of an unregistered app by its raw id and can remove it", async () => {
        const { presenter } = createSetup([
            createOverride({ userId: "u1", app: "legacy", targets: ["a", "b"] })
        ]);

        await presenter.init({ canManage: true });

        const row = presenter.vm.rows[0];
        expect(row.appLabel).toBe("legacy");
        expect(row.targetsLabel).toBe("a, b");
        expect(row.editable).toBe(false);

        presenter.openEdit("u1", "legacy");
        expect(presenter.vm.dialog).toBeNull();

        presenter.openRemove("u1", "legacy");
        expect(presenter.vm.dialog).toEqual({ kind: "remove", userId: "u1", app: "legacy" });
    });

    it("opens nothing before the list is loaded", () => {
        const { presenter } = createSetup([createOverride()]);

        presenter.openAdd();
        presenter.openRemove("user-1", "cms");

        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.canAdd).toBe(false);
    });

    it("offers no Add when no app is registered", async () => {
        const { presenter } = createSetup([], false);

        await presenter.init({ canManage: true });
        presenter.openAdd();

        expect(presenter.vm.canAdd).toBe(false);
        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.empty).toBe(true);
    });

    it("shows no access without the editor permission and loads nothing", async () => {
        const { presenter, getWorkflowSettings } = createSetup([createOverride()]);

        await presenter.init({ canManage: false });

        expect(presenter.vm.status).toBe("noAccess");
        expect(getWorkflowSettings.execute).not.toHaveBeenCalled();
    });

    it("applySaved replaces the list the dialogs read", async () => {
        const { presenter } = createSetup([createOverride({ userId: "u1" })]);
        await presenter.init({ canManage: true });

        presenter.applySaved({
            settings: { exclusions: [], publishingOverrides: [] },
            user: null
        });

        expect(presenter.getOverrides()).toEqual([]);
        expect(presenter.vm.empty).toBe(true);
    });
});
