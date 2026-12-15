import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { WorkflowModels } from "@webiny/workflows/api/domain/workflow/WorkflowModels.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { ListWorkflowsUseCase } from "@webiny/workflows/api/features/workflow/ListWorkflows/index.js";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import { WorkflowReaderView } from "@webiny/workflows/api/domain/workflow/WorkflowReaderView.js";
import { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { CmsWorkflowReadCheck } from "../shared/CmsWorkflowReadCheck.js";
import { ListCmsEntryWorkflowsUseCase as UseCase } from "./abstractions.js";

const PAGE_SIZE = 100;

/**
 * The CMS where-filters cannot express "every `cms.*` model", so this pages through every
 * workflow and keeps the Headless CMS ones (R59).
 */
class ListCmsEntryWorkflowsUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private listWorkflows: ListWorkflowsUseCase.Interface,
        private permissions: WorkflowsPermissions.Interface,
        private getModel: GetModelUseCase.Interface,
        private accessControl: AccessControl.Interface
    ) {}

    public async execute(): UseCase.Return {
        const actor = this.viewer.getActor();
        if (actor.isFail()) {
            return Result.fail(actor.error);
        }

        const workflows: Workflow[] = [];
        const seenCursors = new Set<string>();
        let after: string | null = null;
        do {
            // oxlint-disable-next-line no-await-in-loop -- one query per page of workflows.
            const page: Awaited<ListWorkflowsUseCase.Return> = await this.listWorkflows.execute({
                limit: PAGE_SIZE,
                after
            });
            if (page.isFail()) {
                return Result.fail(page.error);
            }
            workflows.push(
                ...page.value.items.filter(workflow =>
                    WorkflowModels.from(workflow.models).isAppWorkflow(
                        namespace => CmsNamespace.parse(namespace) !== null
                    )
                )
            );
            after = page.value.meta.hasMoreItems ? page.value.meta.cursor : null;
            // Defensive: stop when the engine returns a cursor it returned before.
            if (after) {
                if (seenCursors.has(after)) {
                    break;
                }
                seenCursors.add(after);
            }
        } while (after);

        // Security: only the workflows the identity can read.
        const readCheck = CmsWorkflowReadCheck.from({
            permissions: this.permissions,
            getModel: this.getModel,
            accessControl: this.accessControl
        });
        const readable: Workflow[] = [];
        let canEdit: boolean;
        try {
            canEdit = await this.permissions.canEdit();
            for (const workflow of workflows) {
                // oxlint-disable-next-line no-await-in-loop -- model access is cached per model.
                if (await readCheck.canRead(workflow)) {
                    readable.push(workflow);
                }
            }
        } catch (error) {
            return Result.fail(new WorkflowPersistenceError(error));
        }

        if (canEdit) {
            return Result.ok(readable);
        }
        return Result.ok(readable.map(workflow => WorkflowReaderView.from(workflow).toWorkflow()));
    }
}

export const ListCmsEntryWorkflowsUseCase = UseCase.createImplementation({
    implementation: ListCmsEntryWorkflowsUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        ListWorkflowsUseCase,
        WorkflowsPermissions,
        GetModelUseCase,
        AccessControl
    ]
});
