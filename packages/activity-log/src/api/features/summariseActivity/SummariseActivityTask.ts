import "@webiny/background-tasks/api/types.js";
import { Ai } from "@webiny/api-core/features/ai/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ResolveAiCapabilityUseCase } from "@webiny/ai-powerups/api/features/Capabilities/index.js";
import { withAdditionalInstructions } from "@webiny/ai-powerups/api/features/Capabilities/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { DeterministicSummary } from "~/api/domain/DeterministicSummary.js";
import { GeneratedSummary } from "~/api/domain/GeneratedSummary.js";
import { SummaryPrompt } from "~/api/domain/SummaryPrompt.js";
import { SummaryValues } from "~/api/domain/SummaryValues.js";
import type { SummarySkipReason } from "~/api/domain/types.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { SettleActivitySummaryUseCase } from "~/api/features/activityRecords/SettleActivitySummary/index.js";
import { ACTIVITY_LOG_SUMMARY_CAPABILITY_ID } from "./ActivityLogSummaryCapability.js";
import { ActivitySummaryConfig } from "./abstractions.js";

export const SUMMARISE_ACTIVITY_TASK_ID = "activityLogSummariseSave";

/**
 * Identifiers only, never values: task input is stored on a task entry, kept unless the task cleans
 * up, indexed on some backends, and never cleaned at all for a task that is created but never runs.
 */
export interface ISummariseActivityInput {
    recordId: string;
    /** The record's target and revision, so the job reads it with the per-target query. */
    targetId: string;
    revision: string;
}

type RunParams = TaskHandler.RunParams<ISummariseActivityInput>;
type RunResult = TaskHandler.Result<ISummariseActivityInput>;

interface SettleWithoutAiParams {
    controller: RunParams["controller"];
    recordId: string;
    values: SummaryValues;
    reason: SummarySkipReason;
    detail: string;
}

/**
 * How many records the job reads to find its own. A run is a handful of saves to one revision, so
 * the first page reaches it.
 */
const RECORDS_TO_SEARCH = 50;

/**
 * Writes one record's summary, and clears the values it was written from in the same write.
 *
 * Every exit that finds values clears them. That is the obligation, more than the summary: a path
 * that returned without clearing would leave content on a record until the sweep came, and nothing
 * would look wrong in the meantime.
 *
 * Nothing retries. Without an AI summary the record still gets the mechanical one, so a retry is
 * worth little and a retry storm against a provider costs a lot.
 */
class SummariseActivityTaskHandler implements TaskHandler.Interface<ISummariseActivityInput> {
    constructor(
        private readonly listRecords: ListActivityRecordsRepository.Interface,
        private readonly settleSummary: SettleActivitySummaryUseCase.Interface,
        private readonly config: ActivitySummaryConfig.Interface,
        /**
         * Optional, like the availability check: AI Power-Ups may not be registered, and a task
         * handler that can't be built breaks the task runner for every other task.
         */
        private readonly resolveCapability?: ResolveAiCapabilityUseCase.Interface,
        private readonly ai?: Ai.Interface
    ) {}

    async run(params: RunParams): Promise<RunResult> {
        const { input, controller } = params;

        if (controller.runtime.isAborted()) {
            return controller.response.aborted();
        }

        const record = await this.findRecord(input);

        // The entry was purged or the revision deleted while the job waited: nothing to write to.
        if (!record) {
            return controller.response.done("The record no longer exists.");
        }

        const values = SummaryValues.from(record.summaryState?.values);

        // Settled already, or swept. Writing would overwrite a result that isn't this job's.
        if (values.isEmpty()) {
            return controller.response.done("No values to summarise.");
        }

        const settle = { controller, recordId: input.recordId, values };

        if (!this.resolveCapability || !this.ai) {
            return this.settleWithoutAi({
                ...settle,
                reason: "ai-unavailable",
                detail: "AI Power-Ups is not installed"
            });
        }

        const resolved = await this.resolveCapability.execute(ACTIVITY_LOG_SUMMARY_CAPABILITY_ID);

        if (resolved.isFail()) {
            return this.settleWithoutAi({
                ...settle,
                reason: "ai-unavailable",
                detail: resolved.error.message
            });
        }

        const capability = resolved.value;
        const prompt = SummaryPrompt.for(values);
        const system = withAdditionalInstructions(capability);
        let generated: GeneratedSummary;

        try {
            const result = await this.ai.generateText({
                model: capability.model,
                connection: capability.connection,
                system,
                prompt: prompt.toString(),
                // Low: this is description, and the same change described differently on each run
                // would make the timeline look unreliable.
                temperature: 0.2
            });
            generated = GeneratedSummary.from(result.text);
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            return this.settleWithoutAi({ ...settle, reason: "generation-failed", detail });
        }

        if (!generated.isUsable()) {
            return this.settleWithoutAi({
                ...settle,
                reason: "generation-failed",
                detail: "unusable response"
            });
        }

        const stored = await this.settleSummary.execute({
            recordId: input.recordId,
            summary: generated.toString(),
            kind: "ai"
        });

        // The summary exists and the values are still on the record. The sweep will clear them.
        if (stored.isFail()) {
            return controller.response.error(stored.error);
        }

        return controller.response.done("Summary stored.");
    }

    /**
     * Stores the mechanical summary instead, with the reason there's no AI one, and clears the
     * values in the same write. Every failure comes here, so there is one place that has to clear.
     *
     * A provider outage is no reason for a reader to get less than a save that never qualified for
     * a model: the job holds the same values the mechanical summary is written from.
     *
     * Done rather than an error: the record reads correctly, and "no model configured" reported as
     * a task failure would fill the task list with noise.
     */
    private async settleWithoutAi(params: SettleWithoutAiParams): Promise<RunResult> {
        const fallback = DeterministicSummary.of(params.values, this.config);
        const settled = fallback.settling(params.reason);
        const result = await this.settleSummary.execute({ recordId: params.recordId, ...settled });

        if (result.isFail()) {
            return params.controller.response.error(result.error);
        }

        return params.controller.response.done(
            `No AI summary: ${params.reason} (${params.detail}).`
        );
    }

    /**
     * Storage has no read by id, and nothing else needs one, so the record is found among its
     * revision's records with the per-target query the feature is built on.
     */
    private async findRecord(input: ISummariseActivityInput): Promise<ActivityRecord | null> {
        const listed = await this.listRecords.execute({
            target: { type: "cms-entry", id: input.targetId },
            revision: input.revision,
            limit: RECORDS_TO_SEARCH
        });

        if (listed.isFail()) {
            return null;
        }

        return listed.value.records.find(record => record.id === input.recordId) ?? null;
    }
}

const SummariseActivityHandler = TaskHandler.createImplementation({
    implementation: SummariseActivityTaskHandler,
    dependencies: [
        ListActivityRecordsRepository,
        SettleActivitySummaryUseCase,
        ActivitySummaryConfig,
        [ResolveAiCapabilityUseCase, { optional: true }],
        [Ai, { optional: true }]
    ]
});

class SummariseActivityTaskDefinition implements TaskDefinition.Interface {
    readonly id = SUMMARISE_ACTIVITY_TASK_ID;
    readonly title = "Activity log - summarise a save";
    readonly description =
        "Writes the short description of what changed in one content entry save.";
    /** One pass: a job that could continue is a job that could retry a model call. */
    readonly maxIterations = 1;
    readonly isPrivate = true;
    readonly databaseLogs = false;
    /**
     * A backstop, not a guarantee: cleanup doesn't run after a Lambda timeout, or for a task that
     * never starts. That is why the sweep exists, and why values live on the record, not here.
     */
    readonly selfCleanup: TaskDefinition.SelfCleanup = "always";
    readonly handler = SummariseActivityHandler;
}

export const SummariseActivityTask = TaskDefinition.createImplementation({
    implementation: SummariseActivityTaskDefinition,
    dependencies: []
});
