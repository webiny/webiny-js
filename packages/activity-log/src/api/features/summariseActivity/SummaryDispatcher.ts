import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { DeterministicSummary } from "~/api/domain/DeterministicSummary.js";
import type { EntryTarget } from "~/api/domain/EntryTarget.js";
import { FreeTextFields } from "~/api/domain/FreeTextFields.js";
import { SummaryPlan } from "~/api/domain/SummaryPlan.js";
import { SummaryRoute } from "~/api/domain/SummaryRoute.js";
import { SummaryValues } from "~/api/domain/SummaryValues.js";
import { ExtendActivitySummaryValuesUseCase } from "~/api/features/activityRecords/ExtendActivitySummaryValues/index.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { SettleActivitySummaryUseCase } from "~/api/features/activityRecords/SettleActivitySummary/index.js";
import { ActivitySourceResolver } from "~/api/features/writeActivity/index.js";
import { SUMMARISE_ACTIVITY_TASK_ID } from "./SummariseActivityTask.js";
import type { ISummariseActivityInput } from "./SummariseActivityTask.js";
import { ActivitySummaryConfig } from "./abstractions.js";
import { SummaryModelAvailability } from "./abstractions.js";
import { SummaryDispatcher as Abstraction } from "./abstractions.js";

/**
 * How many of a person's newest records on a revision are searched for their run's head. A run is
 * open for the debounce window, a minute by default, so its saves are the ones a person makes in
 * about that long.
 */
const RUN_LOOKBACK = 25;

/**
 * Routes a save to a summary, and joins it to a run in progress where there is one.
 *
 * A run is one person's consecutive saves to one revision inside the debounce window. It shares one
 * bundle of values and one job, so an editor saving ten times in two minutes costs one model call,
 * not ten.
 */
class SummaryDispatcherImpl implements Abstraction.Interface {
    constructor(
        private readonly listRecords: ListActivityRecordsRepository.Interface,
        private readonly settleSummary: SettleActivitySummaryUseCase.Interface,
        private readonly extendValues: ExtendActivitySummaryValuesUseCase.Interface,
        private readonly sourceResolver: ActivitySourceResolver.Interface,
        private readonly identityContext: IdentityContext.Interface,
        private readonly availability: SummaryModelAvailability.Interface,
        private readonly config: ActivitySummaryConfig.Interface,
        private readonly logger: Logger.Interface,
        /**
         * Optional: without background tasks there is nothing to dispatch to, which degrades like
         * an unconfigured model rather than failing the save.
         */
        private readonly taskService?: TaskService.Interface
    ) {}

    async plan(params: Abstraction.PlanParams): Promise<SummaryPlan> {
        const source = this.sourceResolver.resolve();
        const freeTextFields = FreeTextFields.of(params.model, this.config.freeTextMinLength);

        const route = await SummaryRoute.decide({
            changeset: params.changeset,
            before: params.before,
            after: params.after,
            source,
            isAiAvailable: () => this.availability.isAvailable(),
            freeTextFields,
            rules: this.config
        });

        if (route.kind === "none") {
            return SummaryPlan.skipped(route.reason);
        }

        /*
         * Most saves take this path, and it costs them the route and one string: no read, no stored
         * values, no job, and nothing for the sweep to reclaim.
         */
        if (route.kind === "deterministic") {
            const described = DeterministicSummary.of(route.values, this.config);
            const settled = described.settling(route.reason);

            return SummaryPlan.described(settled);
        }

        if (!this.taskService) {
            return SummaryPlan.skipped("ai-unavailable");
        }

        const previous = await this.latestRunHeadOf(params.target);
        const disposition = previous?.asPreviousSave({
            now: Date.now(),
            debounceWindowMs: this.config.debounceWindowMs,
            sweepThresholdMs: this.config.sweepThresholdMs
        });

        if (previous && disposition === "run") {
            const runValues = SummaryValues.from(previous.summaryState?.values);
            const merged = runValues.extendedWith(route.values);

            // A run stops growing at the ceiling, so a long session gets several summaries.
            if (merged.byteSize() <= this.config.maxValueBytes) {
                return SummaryPlan.joining({ recordId: previous.id, values: merged });
            }
        }

        let reclaimRecordId: string | undefined;
        if (previous && disposition === "reclaim") {
            reclaimRecordId = previous.id;
        }

        const writtenOn = new Date().toISOString();

        return SummaryPlan.dispatching(route.values, writtenOn, reclaimRecordId);
    }

    async follow(plan: SummaryPlan, record: ActivityRecord): Promise<void> {
        /*
         * First, and whatever follows. The record this clears is an earlier one whose values outlived
         * every job that could consume them; records are kept as long as their entry, so the values
         * would otherwise stay. A failed clear only delays it: the scheduled sweep finds the record.
         */
        if (plan.reclaimRecordId) {
            await this.settleSummary.execute({
                recordId: plan.reclaimRecordId,
                reason: "abandoned"
            });
        }

        const extension = plan.extension;

        if (extension) {
            const joined = await this.extendValues.execute({
                recordId: extension.recordId,
                values: extension.values.entries
            });

            /*
             * The run's job settled, or its record went, between the read and the extend, or the
             * extend failed. Either way the save is not covered, so it must not go on claiming the run: the run's sentence would head a
             * group containing a save it never describes. `null` detaches it, making the save its
             * own run. It carries no values, so the clear this write performs clears nothing.
             */
            if (joined.isFail()) {
                this.logger.error(
                    { error: joined.error, recordId: record.id, runId: extension.recordId },
                    "[activity-log] Failed to add a save's values to its run. The save is detached from the run."
                );
            }

            if (joined.isFail() || !joined.value.extended) {
                await this.settleSummary.execute({
                    recordId: record.id,
                    reason: "join-refused",
                    runId: null
                });
            }
            return;
        }

        if (!plan.dispatches || !this.taskService) {
            return;
        }

        /*
         * Identifiers only. Task input is stored on a task entry, kept unless the task cleans up,
         * and indexed on some backends, so the values stay on the record.
         */
        const triggered = await this.taskService.trigger<ISummariseActivityInput>({
            definition: SUMMARISE_ACTIVITY_TASK_ID,
            name: "Activity log summary",
            input: {
                recordId: record.id,
                targetId: record.target.id,
                revision: record.revision
            },
            delay: this.config.dispatchDelaySeconds
        });

        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, recordId: record.id },
                "[activity-log] Failed to dispatch a summary job. The sweep will clear the record's values."
            );
        }
    }

    /**
     * The record heading the run this person's newest save to this revision belongs to. Keyed by
     * both, so a run never merges two revisions or two people. Without an identity to key on there's
     * no run to join: joining the wrong person's run would put one editor's changes in another's
     * summary.
     *
     * The newest record is the head only when it opened its run. A save that joined a run holds no
     * values, so judged on its own it would never be pending, and every save after the second would
     * open a run and a job of its own. A head further back than the page is treated as no run: that
     * costs one extra job, where guessing costs a save its summary.
     */
    private async latestRunHeadOf(target: EntryTarget): Promise<ActivityRecord | null> {
        const actorId = this.identityContext.getIdentity().id;

        if (actorId === "") {
            return null;
        }

        const listed = await this.listRecords.execute({
            target: { type: "cms-entry", id: target.id },
            revision: target.revision,
            actorId,
            limit: RUN_LOOKBACK
        });

        if (listed.isFail()) {
            return null;
        }

        const records = listed.value.records;
        const newest = records[0];

        if (!newest) {
            return null;
        }

        return records.find(record => record.id === newest.summaryRunId) ?? null;
    }
}

export const SummaryDispatcher = Abstraction.createImplementation({
    implementation: SummaryDispatcherImpl,
    dependencies: [
        ListActivityRecordsRepository,
        SettleActivitySummaryUseCase,
        ExtendActivitySummaryValuesUseCase,
        ActivitySourceResolver,
        IdentityContext,
        SummaryModelAvailability,
        ActivitySummaryConfig,
        Logger,
        [TaskService, { optional: true }]
    ]
});
