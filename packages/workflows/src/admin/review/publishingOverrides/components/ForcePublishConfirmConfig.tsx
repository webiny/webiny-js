import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { FORCE_PUBLISH_DIALOG } from "../constants.js";
import { ForcePublishConfirmDialog } from "./ForcePublishConfirmDialog.js";

export const ForcePublishConfirmConfig = () => {
    return (
        <AdminConfig>
            <AdminConfig.Dialog
                name={FORCE_PUBLISH_DIALOG}
                element={<ForcePublishConfirmDialog />}
            />
        </AdminConfig>
    );
};
