import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { Changeset } from "~/api/domain/Changeset.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import { isActivityLogEnabled } from "~/shared/isActivityLogEnabled.js";
import { SummaryPlan } from "~/api/domain/SummaryPlan.js";
import { EntryDiffer } from "~/api/features/diffEntry/index.js";
import { SummaryDispatcher } from "~/api/features/summariseActivity/index.js";
import { ActivityWriter } from "~/api/features/writeActivity/index.js";
import { ModelToModelFieldsMapper } from "./ModelToModelFieldsMapper.js";
import { EntryActivityRecorder as Abstraction } from "./abstractions.js";

/**
 * Turns an entry write into a record: the private-model filter, the changeset, the target and the
 * summary.
 *
 * Actor, source, correlation and storage are the writer's. The writer contains its own failures,
 * but the filter and the diff run before it is reached, so a malformed model or entry is caught
 * here too.
 *
 * The summary is planned and followed in containment of its own. Inside the outer `try` alone, a
 * summary failure would cost the record as well, and a save that lost its activity row because a
 * model couldn't be reached is far worse than one missing a sentence.
 */
class EntryActivityRecorderImpl implements Abstraction.Interface {
    constructor(
        private readonly differ: EntryDiffer.Interface,
        private readonly writer: ActivityWriter.Interface,
        private readonly summaries: SummaryDispatcher.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async record(params: Abstraction.Params): Promise<void> {
        try {
            /*
             * Core features keep their own data as entries of private models: background tasks,
             * folders, record locks, scheduled actions, workflow reviews. None of that is editorial
             * activity on an entry, and recording a workflow's own saves would report every review
             * transition a second time, against the wrong target. Internal models tagged
             * `$collaboration:false` (Tenant, Language, Webhook...) keep no activity log either.
             */
            if (params.model.isPrivate || !isActivityLogEnabled(params.model)) {
                return;
            }

            const target = EntryTarget.of(params.entry);
            const changeset = this.changesetOf(params);
            const summaryPlan = await this.planSummary(params, target, changeset);

            const record = await this.writer.write({
                target,
                action: params.action,
                correlationId: params.correlationId,
                changeset,
                summaryPlan
            });

            // No record means the write failed and was contained: there's nothing to follow up.
            if (record) {
                await this.followSummary(summaryPlan, record);
            }
        } catch (error) {
            this.logger.error(
                { error, action: params.action, entryId: params.entry?.id },
                "[activity-log] Failed to record an entry activity. The CMS write itself was not affected."
            );
        }
    }

    /** Never throws: a planning failure costs the save its summary, never its record. */
    private async planSummary(
        params: Abstraction.Params,
        target: EntryTarget,
        changeset: Changeset
    ): Promise<SummaryPlan> {
        try {
            return await this.summaries.plan({
                model: params.model,
                target,
                changeset: changeset.entries,
                before: params.original?.values,
                after: params.entry.values
            });
        } catch (error) {
            this.reportSummaryFailure(error, target);
            return SummaryPlan.none();
        }
    }

    /** Never throws either: the record is already stored. */
    private async followSummary(plan: SummaryPlan, record: ActivityRecord): Promise<void> {
        try {
            await this.summaries.follow(plan, record);
        } catch (error) {
            this.reportSummaryFailure(error, record.target);
        }
    }

    private reportSummaryFailure(error: unknown, target: { id: string }): void {
        this.logger.error(
            { error, targetId: target.id },
            "[activity-log] Failed to summarise an entry save. The record and the CMS write were not affected."
        );
    }

    /**
     * Only an event carrying both sides of the write has a changeset. Without a before-state the
     * honest answer is an empty one, never "everything changed".
     */
    private changesetOf(params: Abstraction.Params): Changeset {
        if (!params.original) {
            return Changeset.empty();
        }

        return this.differ.diff({
            fields: ModelToModelFieldsMapper.toModelFields(params.model),
            before: params.original.values,
            after: params.entry.values
        });
    }
}

export const EntryActivityRecorder = Abstraction.createImplementation({
    implementation: EntryActivityRecorderImpl,
    dependencies: [EntryDiffer, ActivityWriter, SummaryDispatcher, Logger]
});
