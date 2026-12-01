import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import type { ForcePublishSource } from "~/settings/presentation/forcePublishPage/ForcePublishSource.js";
import { ForcePublishDialogPresenterFeature } from "../feature.js";
import { ForcePublishDialog } from "./ForcePublishDialog.js";

export interface ForcePublishDialogHostProps {
    source: ForcePublishSource;
    mode: "add" | "edit";
    userId: string | null;
    app: string | null;
}

// One transient presenter per mounted dialog; the page is its source.
export const ForcePublishDialogHost = ({
    source,
    mode,
    userId,
    app
}: ForcePublishDialogHostProps) => {
    const { presenter } = useFeature(ForcePublishDialogPresenterFeature);

    useEffect(() => {
        presenter.init({ source });
        const row = source.getOverrides().find(item => item.userId === userId && item.app === app);
        if (mode === "add") {
            presenter.openAdd();
        } else if (row !== undefined) {
            presenter.openEdit(row);
        } else {
            // The row is gone (removed after the page loaded): there is nothing to edit.
            source.closeDialog();
        }
        return () => {
            presenter.dispose();
        };
    }, [presenter, source, mode, userId, app]);

    return <ForcePublishDialog presenter={presenter} />;
};
