import React from "react";
import { useNamedConfirmationDialog } from "@webiny/app-admin";
import { ConfirmationDialog } from "@webiny/app-admin/components/ConfirmationDialog/index.js";
import { ForcePublishNotice } from "./ForcePublishNotice.js";
import type { ForcePublishConfirmParams } from "./ForcePublishConfirmParams.js";

export const ForcePublishConfirmDialog = () => {
    const { params, onConfirm, onCancel, closeDialog } =
        useNamedConfirmationDialog<ForcePublishConfirmParams>();

    return (
        <ConfirmationDialog
            title={"Force publish"}
            loadingLabel={"Publishing..."}
            confirmLabel={"Publish"}
            onConfirm={async () => {
                await onConfirm();
                closeDialog();
            }}
            onCancel={() => {
                onCancel();
                closeDialog();
            }}
        >
            <ForcePublishNotice text={params.text} />
        </ConfirmationDialog>
    );
};
