import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { WorkflowModels } from "@webiny/workflows/api/domain/workflow/WorkflowModels.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import { DeleteWorkflowUseCase } from "@webiny/workflows/api/features/workflow/DeleteWorkflow/index.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import {
    WorkflowHasActiveReviewsError,
    WorkflowNotFoundError,
    WorkflowPersistenceError
} from "@webiny/workflows/api/domain/workflow/errors.js";
import { ReadableBlockingReviewsService } from "@webiny/workflows/api/features/workflow/ReadableBlockingReviews/index.js";
import { CmsEntryTargetReader } from "~/api/features/target/CmsEntryTargetReader/index.js";
import { CmsEntryDeniedFolders } from "~/api/features/target/CmsEntryDeniedFolders/index.js";
import { CmsEntryAccess } from "~/api/features/target/CmsEntryAccess/index.js";
import { DeleteCmsEntryWorkflowUseCase as UseCase } from "./abstractions.js";
import type { WorkflowBlockingReview } from "@webiny/workflows/shared/workflow/WorkflowBlockingReview.js";

class DeleteCmsEntryWorkflowUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private permissions: WorkflowsPermissions.Interface,
        private getWorkflow: GetWorkflowUseCase.Interface,
        private deleteWorkflow: DeleteWorkflowUseCase.Interface,
        private targets: CmsEntryTargetReader.Interface,
        private access: CmsEntryAccess.Interface,
        private readableBlockingReviews: ReadableBlockingReviewsService.Interface,
        private deniedFolders: CmsEntryDeniedFolders.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const actor = this.viewer.getActor();
        if (actor.isFail()) {
            return Result.fail(actor.error);
        }
        let canEdit: boolean;
        try {
            canEdit = await this.permissions.canEdit();
        } catch (error) {
            return Result.fail(new WorkflowPersistenceError(error));
        }
        if (!canEdit) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: "manage workflows" }));
        }

        const existing = await this.getWorkflow.execute({ id: input.id });
        if (existing.isFail()) {
            return Result.fail(existing.error);
        }
        if (
            !WorkflowModels.from(existing.value.models).isAppWorkflow(
                namespace => CmsNamespace.parse(namespace) !== null
            )
        ) {
            return Result.fail(new WorkflowNotFoundError({ id: input.id }));
        }

        const deleted = await this.deleteWorkflow.execute({ id: input.id, actor: actor.value });
        if (deleted.isFail() && deleted.error instanceof WorkflowHasActiveReviewsError) {
            // The first 5 the caller can read, at most 50 checked; the count stays exact (D115, R76).
            // The targets are read in one batch per model and checked in memory (Q79); a failed
            // read throws, which the service counts as unreadable.
            const reviews = await this.readableBlockingReviews.filter(
                deleted.error.data.reviews,
                async blockingReviews => {
                    const revisionIdsByModel = new Map<string, string[]>();
                    for (const review of blockingReviews) {
                        const revisionIds = revisionIdsByModel.get(review.model) ?? [];
                        revisionIds.push(review.targetRevisionId);
                        revisionIdsByModel.set(review.model, revisionIds);
                    }
                    // Keyed by namespace and revision id.
                    const targets = new Map<string, CmsEntryTargetReader.Target>();
                    for (const [model, targetRevisionIds] of revisionIdsByModel) {
                        // One read per model of the workflow, not per review.
                        // oxlint-disable-next-line no-await-in-loop -- one batch read per model of the workflow.
                        const read = await this.targets.readMany({ model, targetRevisionIds });
                        for (const target of read) {
                            targets.set(`${model}:${target.entry.id}`, target);
                        }
                    }
                    const modelIds = Array.from(targets.values()).map(target => {
                        return target.model.modelId;
                    });
                    const folderRule = await this.deniedFolders.createFolderReadRule(modelIds);

                    const readable: WorkflowBlockingReview[] = [];
                    for (const review of blockingReviews) {
                        const target = targets.get(`${review.model}:${review.targetRevisionId}`);
                        if (!target || target.entry.entryId !== review.targetId) {
                            continue;
                        }
                        // oxlint-disable-next-line no-await-in-loop -- in memory: the folder rule and permissions are already loaded.
                        if (await this.access.canRead(target, folderRule)) {
                            readable.push(review);
                        }
                    }
                    return readable;
                }
            );
            return Result.fail(
                new WorkflowHasActiveReviewsError({ count: deleted.error.data.count, reviews })
            );
        }
        return deleted;
    }
}

export const DeleteCmsEntryWorkflowUseCase = UseCase.createImplementation({
    implementation: DeleteCmsEntryWorkflowUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        WorkflowsPermissions,
        GetWorkflowUseCase,
        DeleteWorkflowUseCase,
        CmsEntryTargetReader,
        CmsEntryAccess,
        ReadableBlockingReviewsService,
        CmsEntryDeniedFolders
    ]
});
