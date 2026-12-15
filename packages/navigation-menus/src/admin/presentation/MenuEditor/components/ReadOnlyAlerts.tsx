import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import type { MenuEditorPresenter } from "../abstractions.js";

interface EditorProps {
    presenter: MenuEditorPresenter.Interface;
}

const revisionText = (version: number): string =>
    `You're viewing revision ${version}. Open the latest revision to edit.`;

export const ReadOnlyAlerts = createReactiveComponent(({ presenter }: EditorProps) => {
    const { vm } = presenter;
    return (
        <>
            {vm.viewingRevision ? (
                <Alert type={"info"}>{revisionText(vm.viewingRevision.version)}</Alert>
            ) : null}
            {vm.duplicating ? (
                <Alert type={"info"}>{SHARED_REASONS.duplicatingReadOnly}</Alert>
            ) : null}
        </>
    );
});
