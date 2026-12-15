import { WorkflowModels } from "@webiny/workflows/api/domain/workflow/WorkflowModels.js";
import { StepCandidates } from "@webiny/workflows/api/domain/routing/StepCandidates.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { ListStepCandidatesUseCase } from "@webiny/workflows/api/features/routing/ListStepCandidates/index.js";
import { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { WorkflowNotFoundError } from "@webiny/workflows/api/domain/workflow/errors.js";
import {
    ReviewPersistenceError,
    ReviewTargetNotFoundError
} from "@webiny/workflows/api/domain/review/errors.js";
import { CmsEntryTargetReader } from "~/api/features/target/CmsEntryTargetReader/index.js";
import { CmsEntryAccess } from "~/api/features/target/CmsEntryAccess/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { ListCmsEntryStepCandidatesUseCase as UseCase } from "./abstractions.js";

/**
 * The target checks are `RequestCmsEntryReviewUseCase`'s: a target of another app or one the
 * viewer cannot see is not found (R46), a visible target without write access is not authorized.
 * A workflow of another app is not found either (R128), as `GetCmsEntryWorkflowUseCase` answers.
 * The viewer is the requester the engine leaves out of the list.
 */
class ListCmsEntryStepCandidatesUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private targets: CmsEntryTargetReader.Interface,
        private access: CmsEntryAccess.Interface,
        private getWorkflow: GetWorkflowUseCase.Interface,
        private listCandidates: ListStepCandidatesUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        // A failed team or permission load is a persistence error, never a rejection (R87).
        let viewer: Awaited<CurrentReviewViewer.Return>;
        try {
            viewer = await this.viewer.get();
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (viewer.isFail()) {
            return Result.fail(viewer.error);
        }

        let target: CmsEntryTargetReader.Target | null = null;
        if (CmsNamespace.parse(input.model) !== null) {
            try {
                target = await this.targets.read({
                    model: input.model,
                    targetRevisionId: input.targetRevisionId
                });
            } catch (error) {
                return Result.fail(new ReviewPersistenceError(error));
            }
        }
        if (!target || target.entry.entryId !== input.targetId) {
            return Result.fail(
                new ReviewTargetNotFoundError({
                    model: input.model,
                    targetRevisionId: input.targetRevisionId
                })
            );
        }
        let canWrite: boolean;
        try {
            canWrite = await this.access.canWrite(target);
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (!canWrite) {
            return Result.fail(
                new WorkflowsNotAuthorizedError({ action: "list the step's candidates" })
            );
        }

        const workflow = await this.getWorkflow.execute({ id: input.workflowId });
        if (workflow.isFail()) {
            return Result.fail(workflow.error);
        }
        // R128, R46: another app's workflow is not found here; its name never leaks.
        if (
            !WorkflowModels.from(workflow.value.models).isAppWorkflow(
                namespace => CmsNamespace.parse(namespace) !== null
            )
        ) {
            return Result.fail(new WorkflowNotFoundError({ id: input.workflowId }));
        }

        const candidates = await this.listCandidates.execute({
            workflowId: input.workflowId,
            stepId: input.stepId,
            model: input.model,
            targetId: input.targetId,
            targetRevisionId: input.targetRevisionId,
            requesterId: viewer.value.actor.id
        });
        if (candidates.isFail()) {
            return Result.fail(candidates.error);
        }
        return Result.ok(StepCandidates.redact(candidates.value, viewer.value.permissions));
    }
}

export const ListCmsEntryStepCandidatesUseCase = UseCase.createImplementation({
    implementation: ListCmsEntryStepCandidatesUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        CmsEntryTargetReader,
        CmsEntryAccess,
        GetWorkflowUseCase,
        ListStepCandidatesUseCase
    ]
});
