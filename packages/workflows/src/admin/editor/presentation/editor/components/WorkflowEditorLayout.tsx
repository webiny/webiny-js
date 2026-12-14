import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { SimpleFormContent } from "@webiny/app-admin";
import { SimpleFormFooter } from "@webiny/app-admin";
import { LeftPanel } from "@webiny/app-admin";
import { RightPanel } from "@webiny/app-admin";
import { SplitView } from "@webiny/app-admin";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";
import { EditorDetailLoading } from "./EditorDetailLoading.js";
import { EditorHeader } from "./EditorHeader.js";
import { EditorLoadError } from "./EditorLoadError.js";
import { EditorLoading } from "./EditorLoading.js";
import { EditorNoPermission } from "./EditorNoPermission.js";
import { ModelPanel } from "./ModelPanel.js";
import { OptionsFailureBanner } from "./banners/OptionsFailureBanner.js";
import { SaveBanner } from "./banners/SaveBanner.js";
import { useLeaveGuard } from "./useLeaveGuard.js";
import { NoWorkflowState } from "./NoWorkflowState.js";
import { StepTypePicker } from "./StepTypePicker.js";
import { WorkflowEditorDialogs } from "./dialogs/WorkflowEditorDialogs.js";
import { WorkflowFlow } from "./WorkflowFlow.js";
import type { WorkflowEditorViewPresenter } from "./WorkflowEditorViewPresenter.js";

export interface WorkflowEditorLayoutProps {
    presenter: WorkflowEditorViewPresenter;
    app: Pick<WorkflowEditorAppAdapter, "renderModelIcon">;
    // The step drawer, mounted once beside the editor (`WorkflowEditorView` passes `<StepDrawer source={presenter} stepId={vm.openStepId} />`, R284: the drawer opens and closes its own presenter from `stepId` and calls `source.closeStep()` when it closes itself).
    drawer: React.ReactNode;
}

// The panel layout is saved per page in local storage, so the editor keeps its own namespace.
const SPLIT_VIEW_NAMESPACE = "workflowEditor";
// The model panel opens at the admin sidebar's expanded width (`--spacing-sidebar-expanded`).
const MODEL_PANEL_WIDTH = "256px";

/*
 * The presentational editor: the page states, the model panel and the open workflow's header. It
 * reads the presenter's render-ready view model and calls its commands (R234).
 */
export const WorkflowEditorLayout = createReactiveComponent(function WorkflowEditorLayout(
    props: WorkflowEditorLayoutProps
) {
    const { presenter, app, drawer } = props;
    const vm = presenter.vm;

    let dirty = false;
    let workflowName = "";
    if (vm.header !== null) {
        dirty = vm.header.dirty;
        workflowName = vm.header.name;
    }
    useLeaveGuard(dirty, workflowName);

    if (vm.status === "loading") {
        return <EditorLoading />;
    }
    if (vm.status === "failed") {
        return <EditorLoadError description={vm.error ?? ""} onRetry={() => presenter.retry()} />;
    }
    if (vm.status === "noAccess") {
        return <EditorNoPermission />;
    }

    const header = vm.header;
    const inWorkflow = vm.detail === "workflow" && header !== null;

    let saveBanner: React.ReactNode = null;
    if (vm.saveBanner !== null) {
        saveBanner = (
            <SaveBanner
                banner={vm.saveBanner}
                onReload={() => presenter.reloadDuplicate()}
                onRetry={() => presenter.retrySave()}
                onDismiss={() => presenter.dismissBanner()}
            />
        );
    }

    let optionsBanner: React.ReactNode = null;
    if (vm.optionsBanner !== null) {
        optionsBanner = (
            <OptionsFailureBanner
                banner={vm.optionsBanner}
                onRetry={() => presenter.retryOptions()}
            />
        );
    }

    const banners = (
        <>
            {saveBanner}
            {optionsBanner}
        </>
    );

    let content: React.ReactNode = null;
    if (vm.detail === "loading") {
        content = <EditorDetailLoading />;
    } else if (vm.detail === "workflow" && header !== null) {
        /*
         * One bordered card built from the SimpleForm parts (header, content, footer). `SimpleForm`
         * itself cannot bound its inner column's height, so the card's column is laid out here: the
         * card hugs its content, the header stays put and only the steps scroll once they are taller
         * than the page. The empty footer closes the card's border.
         */
        content = (
            <div data-role="editor-page" className="flex min-h-0 grow flex-col p-lg">
                <div
                    data-role="editor-card"
                    className="mx-auto flex min-h-0 w-full max-w-4xl flex-col"
                >
                    <EditorHeader
                        header={header}
                        onNameChange={name => presenter.setName(name)}
                        onSave={() => presenter.save()}
                        onDelete={() => presenter.requestDelete()}
                    />
                    <SimpleFormContent className="flex min-h-0 grow flex-col p-none">
                        {banners}
                        <div
                            data-role="editor-scroll"
                            className="min-h-0 grow overflow-y-auto px-lg pt-lg"
                        >
                            <WorkflowFlow
                                flow={vm.flow}
                                scrollRequest={vm.scrollRequest}
                                disabled={header.saving}
                                onAddStep={index => presenter.openTypePicker(index)}
                                onEditStep={stepId => presenter.openStep(stepId)}
                                onMoveStep={(from, to) => presenter.moveStep(from, to)}
                                onDeleteStep={stepId => presenter.requestDeleteStep(stepId)}
                            />
                        </div>
                    </SimpleFormContent>
                    <SimpleFormFooter>{null}</SimpleFormFooter>
                </div>
            </div>
        );
    } else if (vm.detail === "empty" && vm.empty !== null) {
        content = (
            <NoWorkflowState
                title={vm.empty.title}
                description={vm.empty.description}
                onCreate={() => presenter.createWorkflow()}
            />
        );
    }

    let picker: React.ReactNode = null;
    if (vm.typePicker !== null) {
        const index = vm.typePicker.index;
        const saving = header !== null && header.saving;
        picker = (
            <StepTypePicker
                options={vm.typePicker.options}
                onPick={type => {
                    // Edits do nothing while a save is in flight (Task 10).
                    if (!saving) {
                        presenter.addStep(index, type);
                    }
                }}
                onClose={() => presenter.closeTypePicker()}
            />
        );
    }

    return (
        <div data-testid="workflow-editor" className="flex h-main-content">
            <SplitView namespace={SPLIT_VIEW_NAMESPACE}>
                <LeftPanel defaultSize={MODEL_PANEL_WIDTH}>
                    <ModelPanel
                        panel={vm.panel}
                        renderIcon={modelId => app.renderModelIcon(modelId)}
                        onSearch={search => presenter.setSearch(search)}
                        onFilter={filter => presenter.setWorkflowFilter(filter)}
                        onCreateWorkflow={modelId => presenter.createWorkflowForModel(modelId)}
                        onDeleteWorkflow={modelId =>
                            presenter.requestDeleteWorkflowForModel(modelId)
                        }
                        onSelect={modelId => presenter.selectModel(modelId)}
                        onLoadMore={() => presenter.loadMore()}
                        onRetry={() => presenter.retryModels()}
                    />
                </LeftPanel>
                <RightPanel>
                    <div className="flex flex-col h-full min-w-0 overflow-hidden">
                        {inWorkflow ? null : banners}
                        {content}
                    </div>
                </RightPanel>
            </SplitView>
            {drawer}
            {picker}
            <WorkflowEditorDialogs
                dialog={vm.dialog}
                onConfirm={() => presenter.confirmDialog()}
                onCancel={() => presenter.cancelDialog()}
            />
        </div>
    );
});
