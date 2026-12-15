import { useSecurity } from "@webiny/app-admin";
import { WorkflowsPermission } from "~/admin/domain/permissions/WorkflowsPermission.js";

interface IHasAccessResponse {
    editor: boolean;
    reassign: boolean;
}

/*
 * The viewer's workflows permissions (R259). The hook only reads the identity; the rules live in
 * `WorkflowsPermission`, which also handles several roles, `workflows.*` and `*`.
 */
export const useWorkflowsPermission = (): IHasAccessResponse => {
    const { identity } = useSecurity();
    const permissions = WorkflowsPermission.fromIdentity(identity).toSet();

    return { editor: permissions.editor, reassign: permissions.reassign };
};
