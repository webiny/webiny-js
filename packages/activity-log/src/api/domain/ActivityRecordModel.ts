import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";

export const ACTIVITY_RECORD_MODEL_ID = "wbyActivityLog";

/**
 * Activity records as a private CMS model, one entry per record.
 *
 * Field choices follow what has to be filterable: `targetId`, `revision` and `actorId` are text
 * fields because reads narrow on them, and everything describing what changed lives in the
 * `changeset` JSON, which nothing queries. The changeset holds paths, labels and operations, never
 * a value.
 *
 * `lifecycleEvents: false`: writing a record must not publish CMS entry events. Capture listens to
 * those events, and webhooks and audit logs would otherwise report the log's own bookkeeping.
 */
class ActivityRecordModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: ACTIVITY_RECORD_MODEL_ID,
                    name: "Activity Log",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    // Sort and pagination key. See `RecordSequence`.
                    sequence: fields.text().label("Sequence").required("Sequence is required."),
                    targetType: fields
                        .text()
                        .label("Target Type")
                        .required("Target type is required."),
                    targetId: fields.text().label("Target ID").required("Target ID is required."),
                    revision: fields.text().label("Revision").required("Revision is required."),
                    /*
                     * `datetime()` defaults to date only, so the variant is stated. Records are
                     * always written as ISO 8601 UTC, which keeps every record an unambiguous
                     * instant.
                     */
                    timestamp: fields
                        .datetime()
                        .label("Timestamp")
                        .required("Timestamp is required.")
                        .withTimezone(),
                    actorId: fields.text().label("Actor ID").required("Actor ID is required."),
                    actorType: fields
                        .text()
                        .label("Actor Type")
                        .required("Actor type is required."),
                    actorDisplayName: fields.text().label("Actor Display Name"),
                    action: fields.text().label("Action").required("Action is required."),
                    source: fields.text().label("Source").required("Source is required."),
                    correlationId: fields
                        .text()
                        .label("Correlation ID")
                        .required("Correlation ID is required."),
                    changeset: fields.json().label("Changeset"),
                    // Which part of the target the action concerned, such as a workflow step.
                    subjectId: fields.text().label("Subject ID"),
                    subjectLabel: fields.text().label("Subject Label"),
                    // Whether a note was attached. Never the note itself.
                    hasNote: fields.boolean().label("Has Note"),
                    truncated: fields.boolean().label("Changeset Truncated"),
                    // The generated sentence: the one stored field that may quote content.
                    summary: fields.longText().label("Summary"),
                    summaryKind: fields.text().label("Summary Kind"),
                    summaryRunId: fields.text().label("Summary Run ID"),
                    /*
                     * Job bookkeeping. `summaryValues` holds content values only between the save
                     * that produced them and the job that consumes them, which clears them in the
                     * same write that stores the summary.
                     */
                    summaryTaskId: fields.text().label("Summary Task ID"),
                    summaryValues: fields.json().label("Summary Values"),
                    /*
                     * Separate from `timestamp`, because the sweep ages values by when they were
                     * written, which for a run of saves is not when the change happened.
                     */
                    summaryValuesWrittenOn: fields
                        .datetime()
                        .label("Summary Values Written On")
                        .withTimezone(),
                    summaryReason: fields.text().label("Summary Reason")
                }))
        ];
    }
}

export const ActivityRecordModel = ModelFactory.createImplementation({
    implementation: ActivityRecordModelImpl,
    dependencies: []
});
