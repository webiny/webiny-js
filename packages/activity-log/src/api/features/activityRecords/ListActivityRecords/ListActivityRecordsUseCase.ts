import { Result } from "@webiny/feature/api";
import { GetLatestRevisionByEntryIdIncludingDeletedUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivityTargetNotFoundError } from "~/api/domain/ActivityTargetNotFoundError.js";
import { ActivityTimelineNotAuthorizedError } from "~/api/domain/ActivityTimelineNotAuthorizedError.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import { ActivityLogPermissions } from "~/api/features/permissions/index.js";
import { ActivityChangesetFilter } from "./abstractions.js";
import { ActivitySummaryVisibility } from "./abstractions.js";
import { ListActivityRecordsRepository } from "./abstractions.js";
import { ListActivityRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";

const MAX_PAGE_SIZE = 100;

/**
 * Reads a page of an entry's timeline for the caller.
 *
 * The checks run in a fixed order, and the order is the point:
 *
 *   1. `activityLog.timeline`: may this caller read timelines at all?
 *   2. Resolve the model. Only now is it safe to tell a missing target from a forbidden one.
 *   3. Read the target entry within that model, which both authorises the read and proves the
 *      target lives in that model.
 *
 * Resolving before checking the permission would tell a caller without it whether a target exists,
 * for any entry in the installation.
 *
 * Step 3 reads the entry rather than only checking model access because `modelId` comes from the
 * caller and records are keyed by target id alone. Checking access against the given model and
 * then listing by id would let a caller name a model they can read and the id of an entry in one
 * they can't. Reading the entry within the model fails when it isn't there. The variant that
 * includes deleted entries is deliberate: trashing and restoring are recorded, so a binned entry's
 * timeline must stay readable.
 */
class ListActivityRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: ActivityLogPermissions.Interface,
        private readonly getModel: GetModelUseCase.Interface,
        private readonly getTargetEntry: GetLatestRevisionByEntryIdIncludingDeletedUseCase.Interface,
        private readonly repository: ListActivityRecordsRepository.Interface,
        private readonly changesetFilter: ActivityChangesetFilter.Interface,
        private readonly summaryVisibility: ActivitySummaryVisibility.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params) {
        const canReadTimeline = await this.permissions.canAccess("timeline");

        if (!canReadTimeline) {
            return Result.fail(new ActivityTimelineNotAuthorizedError());
        }

        // Only entries have timelines so far. Answered after the permission check, like any miss.
        const target = EntryTarget.parseTarget(params.target.type, params.target.id);

        if (!target) {
            return Result.fail(new ActivityTargetNotFoundError(params.target.id));
        }

        const canSeeActor = await this.permissions.canAccess("actor");

        /*
         * Filtering by actor answers "did this person touch this entry" without showing a name, so
         * it needs the actor permission too. Refused rather than ignored, so a caller never gets
         * unfiltered records while believing they are filtered.
         */
        if (params.actorId && !canSeeActor) {
            return Result.fail(new ActivityTimelineNotAuthorizedError());
        }

        const modelResult = await this.getModel.execute(params.modelId);

        // The CMS refuses a model the caller may not read before it looks for any entry in it.
        if (modelResult.isFail() && modelResult.error.code === "Cms/Model/NotAuthorized") {
            return Result.fail(new ActivityTimelineNotAuthorizedError());
        }

        if (modelResult.isFail()) {
            return Result.fail(new ActivityTargetNotFoundError(params.target.id));
        }

        const model = modelResult.value;
        const targetEntry = await this.getTargetEntry.execute(model, { id: target.id });

        /*
         * Either the caller may not read the entry, or it isn't in this model. The CMS answers a
         * direct read of the entry the same way, so neither answer discloses anything new.
         */
        if (targetEntry.isFail() && targetEntry.error.code === "Cms/Entry/NotAuthorized") {
            return Result.fail(new ActivityTimelineNotAuthorizedError());
        }

        if (targetEntry.isFail()) {
            return Result.fail(new ActivityTargetNotFoundError(target.id));
        }

        /*
         * Bounded because everything after storage (filtering, redaction, the response) scales with
         * the page, and the store may already read far more than the page to produce it.
         */
        const limit =
            params.limit === undefined
                ? undefined
                : Math.min(Math.max(params.limit, 1), MAX_PAGE_SIZE);

        const listed = await this.repository.execute({
            target,
            revision: params.revision,
            actorId: params.actorId,
            limit,
            cursor: params.cursor
        });

        if (listed.isFail()) {
            return Result.fail(listed.error);
        }

        const filtered = await this.changesetFilter.filter(listed.value.records, model);
        const visible = await this.withSummariesThisReaderMaySee(filtered, model);
        let records = visible;

        if (!canSeeActor) {
            records = visible.map(record => record.withRedactedActor());
        }

        return Result.ok({
            records,
            cursor: listed.value.cursor,
            hasMore: listed.value.hasMore
        });
    }

    /**
     * Withholding a summary takes the sentence and nothing else: the record keeps its actor, time
     * and changeset, so the row reads like the many records that never had a summary.
     */
    private async withSummariesThisReaderMaySee(
        records: ActivityRecord[],
        model: CmsModel
    ): Promise<ActivityRecord[]> {
        const hidden = await this.summaryVisibility.hidden(records, model);

        if (hidden.size === 0) {
            return records;
        }

        return records.map(record => {
            if (hidden.has(record.id)) {
                return record.withoutSummary();
            }
            return record;
        });
    }
}

export const ListActivityRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListActivityRecordsUseCaseImpl,
    dependencies: [
        ActivityLogPermissions,
        GetModelUseCase,
        GetLatestRevisionByEntryIdIncludingDeletedUseCase,
        ListActivityRecordsRepository,
        ActivityChangesetFilter,
        ActivitySummaryVisibility
    ]
});
