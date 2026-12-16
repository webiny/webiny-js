import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { RevisionText } from "~/admin/presentation/MenuEditor/Revisions/RevisionText.js";

interface EditorProps {
    presenter: MenuEditorPresenter.Interface;
}

export const ReadOnlyAlerts = createReactiveComponent(({ presenter }: EditorProps) => {
    const { vm } = presenter;
    return (
        <>
            {vm.viewingRevision ? (
                <Alert type={"info"}>{RevisionText.viewing(vm.viewingRevision.version)}</Alert>
            ) : null}
            {vm.duplicating ? (
                <Alert type={"info"}>{SHARED_REASONS.duplicatingReadOnly}</Alert>
            ) : null}
        </>
    );
});
