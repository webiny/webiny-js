import React from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { CmsEntryListFormPresenterFeature } from "~/admin/presentation/CmsEntryListForm/feature.js";
import { CmsEntryListQueryFields } from "./CmsEntryListQueryFields.js";

export const CmsEntryListForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, onKeep, kept, showUnfinished, saveAttempt } = props;
    const { presenter } = useFeature(CmsEntryListFormPresenterFeature);
    const { vm } = presenter;

    useEffect(() => {
        presenter.init({ data, errors, onChange, onKeep, kept, showUnfinished, saveAttempt });
        return () => presenter.dispose();
        // Mount only; later props go through `update`.
    }, [presenter]);

    useEffect(() => {
        presenter.update({ data, errors, onChange, onKeep, kept, showUnfinished, saveAttempt });
        // `kept` and `showUnfinished` are read on mount only.
    }, [presenter, data, errors, onChange, onKeep, saveAttempt]);

    /*
     * Described models always list the folder and the system dates. The folders come first: a
     * stored folder condition would read "not available" until they answer.
     */
    const described = vm.fields.length > 0 && !vm.foldersLoading;

    return (
        <div className={"flex flex-col gap-lg"}>
            {vm.describeError ? (
                <Alert type={"danger"} variant={"subtle"} size={"sm"}>
                    {vm.describeError}
                </Alert>
            ) : null}
            {described ? (
                <CmsEntryListQueryFields presenter={presenter} readOnly={readOnly} />
            ) : null}
        </div>
    );
});

CmsEntryListForm.displayName = "CmsEntryListForm";
