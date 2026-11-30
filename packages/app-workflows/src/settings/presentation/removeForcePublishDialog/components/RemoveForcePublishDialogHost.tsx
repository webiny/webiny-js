import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import type { ForcePublishSource } from "~/settings/presentation/forcePublishPage/ForcePublishSource.js";
import { RemoveForcePublishDialogPresenterFeature } from "../feature.js";
import { SettingsRemoveDialog } from "~/settings/presentation/components/SettingsRemoveDialog.js";

export interface RemoveForcePublishDialogHostProps {
    source: ForcePublishSource;
    userId: string;
    app: string;
}

// One transient presenter per mounted Remove dialog; the page is its source.
export const RemoveForcePublishDialogHost = ({
    source,
    userId,
    app
}: RemoveForcePublishDialogHostProps) => {
    const { presenter } = useFeature(RemoveForcePublishDialogPresenterFeature);

    useEffect(() => {
        presenter.init({ source, userId, app });
        return () => {
            presenter.dispose();
        };
    }, [presenter, source, userId, app]);

    return (
        <SettingsRemoveDialog
            presenter={presenter}
            testId="remove-force-publish-dialog"
            alertTestId="remove-force-publish-alert"
        />
    );
};
