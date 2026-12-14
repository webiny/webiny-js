import { Container } from "@webiny/di";
import { createFakeListWorkflowUsersUseCase } from "~/admin/config/testing/fakeListWorkflowUsersUseCase.js";
import type { FakeListWorkflowUsersUseCase } from "~/admin/config/testing/fakeListWorkflowUsersUseCase.js";
import { createFakeEditorToasts } from "~/admin/editor/testing/fakeWorkflowEditorToasts.js";
import type { FakeWorkflowEditorToasts } from "~/admin/editor/testing/fakeWorkflowEditorToasts.js";
import { WorkflowEditorToasts } from "~/admin/editor/toasts/abstractions.js";
import { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import { ExclusionDialogPresenter } from "~/admin/settings/presentation/exclusionDialog/abstractions.js";
import { ExclusionDialogPresenterFeature } from "~/admin/settings/presentation/exclusionDialog/feature.js";
import { createFakeUpdateWorkflowSettingsUseCase } from "~/admin/settings/testing/fakeUpdateWorkflowSettingsUseCase.js";
import type { FakeUpdateWorkflowSettingsUseCase } from "~/admin/settings/testing/fakeUpdateWorkflowSettingsUseCase.js";
import { UpdateWorkflowSettingsUseCase } from "~/admin/settings/useCases/updateWorkflowSettings/abstractions.js";

export interface ExclusionDialogSetup {
    presenter: ExclusionDialogPresenter.Interface;
    updateWorkflowSettings: FakeUpdateWorkflowSettingsUseCase;
    listWorkflowUsers: FakeListWorkflowUsersUseCase;
    toasts: FakeWorkflowEditorToasts;
}

// An Add / Edit dialog presenter over one fake per injected use case (R355).
export const createExclusionDialogSetup = (): ExclusionDialogSetup => {
    const updateWorkflowSettings = createFakeUpdateWorkflowSettingsUseCase();
    const listWorkflowUsers = createFakeListWorkflowUsersUseCase();
    const toasts = createFakeEditorToasts();

    const container = new Container();
    container.registerInstance(UpdateWorkflowSettingsUseCase, updateWorkflowSettings);
    container.registerInstance(ListWorkflowUsersUseCase, listWorkflowUsers);
    container.registerInstance(WorkflowEditorToasts, toasts);
    ExclusionDialogPresenterFeature.register(container);
    const presenter = container.resolve(ExclusionDialogPresenter);

    return { presenter, updateWorkflowSettings, listWorkflowUsers, toasts };
};
