import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import type { IPermission } from "@webiny/app-admin/domain/Identity.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { createFakeListAiModelsUseCase } from "~/admin/config/testing/fakeListAiModelsUseCase.js";
import type { FakeListAiModelsUseCase } from "~/admin/config/testing/fakeListAiModelsUseCase.js";
import { createFakeListAiToolsUseCase } from "~/admin/config/testing/fakeListAiToolsUseCase.js";
import type { FakeListAiToolsUseCase } from "~/admin/config/testing/fakeListAiToolsUseCase.js";
import { createFakeListAutomationDefinitionsUseCase } from "~/admin/config/testing/fakeListAutomationDefinitionsUseCase.js";
import type { FakeListAutomationDefinitionsUseCase } from "~/admin/config/testing/fakeListAutomationDefinitionsUseCase.js";
import { createFakeListNotificationTransportsUseCase } from "~/admin/config/testing/fakeListNotificationTransportsUseCase.js";
import type { FakeListNotificationTransportsUseCase } from "~/admin/config/testing/fakeListNotificationTransportsUseCase.js";
import { createFakeListStepTypesUseCase } from "~/admin/config/testing/fakeListStepTypesUseCase.js";
import type { FakeListStepTypesUseCase } from "~/admin/config/testing/fakeListStepTypesUseCase.js";
import { createFakeListWorkflowTeamsUseCase } from "~/admin/config/testing/fakeListWorkflowTeamsUseCase.js";
import type { FakeListWorkflowTeamsUseCase } from "~/admin/config/testing/fakeListWorkflowTeamsUseCase.js";
import { createFakeListWorkflowUsersUseCase } from "~/admin/config/testing/fakeListWorkflowUsersUseCase.js";
import type { FakeListWorkflowUsersUseCase } from "~/admin/config/testing/fakeListWorkflowUsersUseCase.js";
import { ListAiModelsUseCase } from "~/admin/config/useCases/listAiModels/abstractions.js";
import { ListAiToolsUseCase } from "~/admin/config/useCases/listAiTools/abstractions.js";
import { ListAutomationDefinitionsUseCase } from "~/admin/config/useCases/listAutomationDefinitions/abstractions.js";
import { ListNotificationTransportsUseCase } from "~/admin/config/useCases/listNotificationTransports/abstractions.js";
import { ListStepTypesUseCase } from "~/admin/config/useCases/listStepTypes/abstractions.js";
import { ListWorkflowTeamsUseCase } from "~/admin/config/useCases/listWorkflowTeams/abstractions.js";
import { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowTeamList } from "~/admin/editor/domain/types.js";
import { WorkflowEditorPresenter } from "~/admin/editor/presentation/editor/abstractions.js";
import type { WorkflowEditorInitParams } from "~/admin/editor/presentation/editor/abstractions.js";
import { WorkflowEditorPresenterFeature } from "~/admin/editor/presentation/editor/feature.js";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { EditorOptionsPresenterFeature } from "~/admin/editor/presentation/editorOptions/feature.js";
import { ModelPanelPresenter } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import { ModelPanelPresenterFeature } from "~/admin/editor/presentation/modelPanel/feature.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { createStepTypes } from "~/admin/editor/testing/draftFixtures.js";
import { createWebhookAutomation } from "~/admin/editor/testing/draftFixtures.js";
import { createAiModel } from "~/admin/editor/testing/editorFixtures.js";
import { createAiTool } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowTeamSummary } from "~/admin/editor/testing/editorFixtures.js";
import { createFakeEditorToasts } from "~/admin/editor/testing/fakeWorkflowEditorToasts.js";
import type { FakeWorkflowEditorToasts } from "~/admin/editor/testing/fakeWorkflowEditorToasts.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createRoutingInspection } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import type { FakeDeleteWorkflowUseCase } from "~/admin/editor/testing/editorUseCaseFakes.js";
import type { FakeFolderExistsUseCase } from "~/admin/editor/testing/editorUseCaseFakes.js";
import type { FakeListAppFoldersUseCase } from "~/admin/editor/testing/editorUseCaseFakes.js";
import type { FakeGetWorkflowUseCase } from "~/admin/editor/testing/editorUseCaseFakes.js";
import type { FakeInspectRoutingUseCase } from "~/admin/editor/testing/editorUseCaseFakes.js";
import type { FakeListWorkflowModelsUseCase } from "~/admin/editor/testing/editorUseCaseFakes.js";
import type { FakeStoreWorkflowUseCase } from "~/admin/editor/testing/editorUseCaseFakes.js";
import { DeleteWorkflowUseCase } from "~/admin/editor/useCases/deleteWorkflow/abstractions.js";
import { FolderExistsUseCase } from "~/admin/editor/useCases/folderExists/abstractions.js";
import { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";
import { GetWorkflowUseCase } from "~/admin/editor/useCases/getWorkflow/abstractions.js";
import { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import { ListWorkflowModelsUseCase } from "~/admin/editor/useCases/listWorkflowModels/abstractions.js";
import { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { createFakeAppAdapter } from "~/admin/editor/testing/fakeEditorAppAdapter.js";
import type { FakeEditorAppAdapter } from "~/admin/editor/testing/fakeEditorAppAdapter.js";
import { WorkflowEditorToasts } from "~/admin/editor/toasts/abstractions.js";
import { createWorkflowsIdentityContext } from "~/admin/review/testing/createWorkflowsIdentityContext.js";

export interface EditorPresenterSetupOptions {
    // Whether the viewer has the workflows `editor` permission; default true.
    editor?: boolean;
    reassign?: boolean;
    appKind?: WorkflowAppKind;
}

export interface EditorPresenterSetup {
    presenter: WorkflowEditorPresenter.Interface;
    // The singletons the editor coordinates, resolved from the same container.
    panel: ModelPanelPresenter.Interface;
    editorOptions: EditorOptionsPresenter.Interface;
    referenceOptions: ReferenceOptionsPresenter.Interface;
    container: Container;
    listWorkflowModels: FakeListWorkflowModelsUseCase;
    getWorkflow: FakeGetWorkflowUseCase;
    storeWorkflow: FakeStoreWorkflowUseCase;
    deleteWorkflow: FakeDeleteWorkflowUseCase;
    inspectRouting: FakeInspectRoutingUseCase;
    folderExists: FakeFolderExistsUseCase;
    listAppFolders: FakeListAppFoldersUseCase;
    listStepTypes: FakeListStepTypesUseCase;
    listAutomationDefinitions: FakeListAutomationDefinitionsUseCase;
    listNotificationTransports: FakeListNotificationTransportsUseCase;
    listAiModels: FakeListAiModelsUseCase;
    listAiTools: FakeListAiToolsUseCase;
    listWorkflowTeams: FakeListWorkflowTeamsUseCase;
    listWorkflowUsers: FakeListWorkflowUsersUseCase;
    toasts: FakeWorkflowEditorToasts;
    app: FakeEditorAppAdapter;
    params: WorkflowEditorInitParams;
}

/*
 * A presenter with one fake per injected use case (R355) and fakes for everything else it talks
 * to. Defaults: the viewer is an editor; one model row `Article` bound to the workflow `Article
 * review` with one People step on the team `Editors` (Task 5's fakes); all three step types, the AI
 * editor present with one model and one tool; one automation covering every model; the e-mail
 * transport; one team; no user.
 */
export const createEditorPresenterSetup = (
    options: EditorPresenterSetupOptions = {}
): EditorPresenterSetup => {
    const permission: IPermission = {
        name: "workflows",
        editor: options.editor ?? true,
        reassign: options.reassign ?? false
    };
    // The defaults of the old bundle fake: one model row bound to the default workflow, which every
    // read, store and delete answers; a rule decision for the inspection; every folder exists.
    const workflow = createEditorWorkflow();
    const modelPage = createWorkflowModelPage();
    const inspection = createRoutingInspection();
    const listWorkflowModels: FakeListWorkflowModelsUseCase = {
        execute: vi.fn().mockResolvedValue(Result.ok(modelPage))
    };
    const getWorkflow: FakeGetWorkflowUseCase = {
        execute: vi.fn().mockResolvedValue(Result.ok(workflow))
    };
    const storeWorkflow: FakeStoreWorkflowUseCase = {
        execute: vi.fn().mockResolvedValue(Result.ok(workflow))
    };
    const deleteWorkflow: FakeDeleteWorkflowUseCase = {
        execute: vi.fn().mockResolvedValue(Result.ok(workflow))
    };
    const inspectRouting: FakeInspectRoutingUseCase = {
        execute: vi.fn().mockResolvedValue(Result.ok(inspection))
    };
    const folderExists: FakeFolderExistsUseCase = {
        execute: vi.fn().mockResolvedValue(Result.ok(true))
    };

    const listAppFolders: FakeListAppFoldersUseCase = {
        execute: vi.fn().mockResolvedValue(Result.ok([]))
    };

    const stepTypes = createStepTypes();
    const listStepTypes = createFakeListStepTypesUseCase();
    listStepTypes.execute.mockResolvedValue(Result.ok(stepTypes));

    const webhookAutomation = createWebhookAutomation();
    const listAutomationDefinitions = createFakeListAutomationDefinitionsUseCase();
    listAutomationDefinitions.execute.mockResolvedValue(Result.ok([webhookAutomation]));

    const listNotificationTransports = createFakeListNotificationTransportsUseCase();

    const aiModel = createAiModel();
    const listAiModels = createFakeListAiModelsUseCase();
    listAiModels.execute.mockResolvedValue(Result.ok([aiModel]));

    const aiTool = createAiTool();
    const listAiTools = createFakeListAiToolsUseCase();
    listAiTools.execute.mockResolvedValue(Result.ok([aiTool]));

    const team = createWorkflowTeamSummary();
    const teamList: WorkflowTeamList = { teams: [team], missingIds: [] };
    const listWorkflowTeams = createFakeListWorkflowTeamsUseCase();
    listWorkflowTeams.execute.mockResolvedValue(Result.ok(teamList));

    const listWorkflowUsers = createFakeListWorkflowUsersUseCase();

    const toasts = createFakeEditorToasts();
    const app = createFakeAppAdapter(options.appKind ?? "cms");

    const identityContext = createWorkflowsIdentityContext({ permissions: [permission] });
    const container = new Container();
    container.registerInstance(IdentityContext, identityContext);
    container.registerInstance(ListStepTypesUseCase, listStepTypes);
    container.registerInstance(ListAutomationDefinitionsUseCase, listAutomationDefinitions);
    container.registerInstance(ListNotificationTransportsUseCase, listNotificationTransports);
    container.registerInstance(ListAiModelsUseCase, listAiModels);
    container.registerInstance(ListAiToolsUseCase, listAiTools);
    container.registerInstance(ListWorkflowTeamsUseCase, listWorkflowTeams);
    container.registerInstance(ListWorkflowUsersUseCase, listWorkflowUsers);
    container.registerInstance(WorkflowEditorToasts, toasts);
    container.registerInstance(ListWorkflowModelsUseCase, listWorkflowModels);
    container.registerInstance(GetWorkflowUseCase, getWorkflow);
    container.registerInstance(StoreWorkflowUseCase, storeWorkflow);
    container.registerInstance(DeleteWorkflowUseCase, deleteWorkflow);
    container.registerInstance(InspectRoutingUseCase, inspectRouting);
    container.registerInstance(FolderExistsUseCase, folderExists);
    container.registerInstance(ListAppFoldersUseCase, listAppFolders);
    ModelPanelPresenterFeature.register(container);
    EditorOptionsPresenterFeature.register(container);
    ReferenceOptionsPresenterFeature.register(container);
    WorkflowEditorPresenterFeature.register(container);
    const presenter = container.resolve(WorkflowEditorPresenter);
    const panel = container.resolve(ModelPanelPresenter);
    const editorOptions = container.resolve(EditorOptionsPresenter);
    const referenceOptions = container.resolve(ReferenceOptionsPresenter);

    const params: WorkflowEditorInitParams = { app };

    return {
        presenter,
        panel,
        editorOptions,
        referenceOptions,
        container,
        listWorkflowModels,
        getWorkflow,
        storeWorkflow,
        deleteWorkflow,
        inspectRouting,
        folderExists,
        listAppFolders,
        listStepTypes,
        listAutomationDefinitions,
        listNotificationTransports,
        listAiModels,
        listAiTools,
        listWorkflowTeams,
        listWorkflowUsers,
        toasts,
        app,
        params
    };
};
