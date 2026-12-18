import React from "react";
import { observer } from "mobx-react-lite";
import { Alert } from "@webiny/admin-ui";
import { ContentEntryFormContent } from "@webiny/app-headless-cms/presentation/contentEntries/views/layout/index.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useWorkflowState } from "@webiny/app-workflows";
import { Components } from "@webiny/app-workflows";
import { CMS_MODEL_SINGLETON_TAG } from "@webiny/app-headless-cms-common";

const {
    ContentReview: { WorkflowStateBar }
} = Components;

export const ContentEntryFormWorkflow = ContentEntryFormContent.createDecorator(Original => {
    return observer(function ContentEntryFormWorkflowDecorator(props) {
        const formPresenter = useContentEntryFormPresenter();
        const { presenter } = useWorkflowState();
        const model = formPresenter.vm.model;

        const isSingleton = model.tags.includes(CMS_MODEL_SINGLETON_TAG);

        if (isSingleton || formPresenter.vm.isNewEntry || !presenter.vm.hasWorkflow) {
            return <Original {...props} />;
        }

        // The form presenter decides whether a review blocks saving; the warning follows it.
        let unsavedChangesWarning: React.ReactNode = null;
        if (presenter.vm.hasState && !formPresenter.vm.canSave) {
            unsavedChangesWarning = (
                <Alert type="danger" className={"mt-sm"}>
                    This revision has a content review and can&apos;t be changed. Create a new
                    revision to make changes.
                </Alert>
            );
        }

        return (
            <>
                <div
                    className={
                        "max-w-screen bg-white p-sm border-solid border-b-sm border-neutral-dimmed"
                    }
                >
                    <WorkflowStateBar />
                    {unsavedChangesWarning}
                </div>
                <Original {...props} />
            </>
        );
    });
});
