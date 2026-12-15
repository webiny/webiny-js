import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { ReactComponent as WorkflowsIcon } from "@webiny/icons/account_tree.svg";
import { WORKFLOWS_ACCESS_COPY } from "~/admin/domain/permissions/workflowsAccessCopy.js";
import { WorkflowsRolePermissions } from "./WorkflowsRolePermissions.js";

const { Security } = AdminConfig;

export const SecurityPermissions = () => {
    return (
        <AdminConfig>
            <Security.Permissions
                name="workflows"
                title={WORKFLOWS_ACCESS_COPY.title}
                description={WORKFLOWS_ACCESS_COPY.description}
                icon={<WorkflowsIcon />}
                element={<WorkflowsRolePermissions />}
            />
        </AdminConfig>
    );
};
