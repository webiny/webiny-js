import { useSecurity } from "@webiny/app-admin";
import { WorkflowsPermission } from "~/admin/domain/permissions/WorkflowsPermission.js";

interface IHasAccessResponse {
    editor: boolean;
    reassign: boolean;
}

export const useWorkflowsPermission = (): IHasAccessResponse => {
    const { identity } = useSecurity();
    const permissions = WorkflowsPermission.fromIdentity(identity).toSet();

    return { editor: permissions.editor, reassign: permissions.reassign };
};
