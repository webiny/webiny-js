import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import type { ExclusionsSource } from "~/admin/settings/presentation/exclusionsPage/ExclusionsSource.js";
import { RemoveExclusionDialogPresenterFeature } from "../feature.js";
import { SettingsRemoveDialog } from "~/admin/settings/presentation/components/SettingsRemoveDialog.js";

export interface RemoveExclusionDialogHostProps {
    source: ExclusionsSource;
    userId: string;
}

export const RemoveExclusionDialogHost = ({ source, userId }: RemoveExclusionDialogHostProps) => {
    const { presenter } = useFeature(RemoveExclusionDialogPresenterFeature);

    useEffect(() => {
        presenter.init({ source, userId });
        return () => {
            presenter.dispose();
        };
    }, [presenter, source, userId]);

    return (
        <SettingsRemoveDialog
            presenter={presenter}
            testId="remove-exclusion-dialog"
            alertTestId="remove-exclusion-alert"
        />
    );
};
