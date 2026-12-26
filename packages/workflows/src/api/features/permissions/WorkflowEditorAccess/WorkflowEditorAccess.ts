import { Result } from "@webiny/feature/api";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import { CurrentReviewViewer } from "~/api/features/identity/CurrentReviewViewer/index.js";
import { WorkflowsPermissions } from "~/api/features/permissions/WorkflowsPermissions/index.js";
import { WorkflowEditorAccess as Abstraction } from "./abstractions.js";

class WorkflowEditorAccessImpl implements Abstraction.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private permissions: WorkflowsPermissions.Interface
    ) {}

    public async check(action: string): Abstraction.Return {
        const actor = this.viewer.getActor();
        if (actor.isFail()) {
            return Result.fail(actor.error);
        }
        let canEdit: boolean;
        try {
            canEdit = await this.permissions.canEdit();
        } catch (error) {
            return Result.fail(new WorkflowLookupError(error));
        }
        if (!canEdit) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action }));
        }
        return Result.ok();
    }
}

export const WorkflowEditorAccess = Abstraction.createImplementation({
    implementation: WorkflowEditorAccessImpl,
    dependencies: [CurrentReviewViewer, WorkflowsPermissions]
});
