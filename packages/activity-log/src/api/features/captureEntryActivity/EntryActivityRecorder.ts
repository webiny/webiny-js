import { Logger } from "@webiny/api-core/features/logger/index.js";
import { Changeset } from "~/api/domain/Changeset.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import { EntryDiffer } from "~/api/features/diffEntry/index.js";
import { ActivityWriter } from "~/api/features/writeActivity/index.js";
import { ModelToModelFieldsMapper } from "./ModelToModelFieldsMapper.js";
import { EntryActivityRecorder as Abstraction } from "./abstractions.js";

/**
 * Turns an entry write into a record: the private-model filter, the changeset and the target.
 *
 * Actor, source, correlation and storage are the writer's. The writer contains its own failures,
 * but the filter and the diff run before it is reached, so a malformed model or entry is caught
 * here too.
 */
class EntryActivityRecorderImpl implements Abstraction.Interface {
    constructor(
        private readonly differ: EntryDiffer.Interface,
        private readonly writer: ActivityWriter.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async record(params: Abstraction.Params): Promise<void> {
        try {
            /*
             * Core features keep their own data as entries of private models: background tasks,
             * folders, record locks, scheduled actions, workflow reviews. None of that is editorial
             * activity on an entry, and recording a workflow's own saves would report every review
             * transition a second time, against the wrong target.
             */
            if (params.model.isPrivate) {
                return;
            }

            await this.writer.write({
                target: EntryTarget.of(params.entry),
                action: params.action,
                correlationId: params.correlationId,
                changeset: this.changesetOf(params)
            });
        } catch (error) {
            this.logger.error(
                { error, action: params.action, entryId: params.entry?.id },
                "[activity-log] Failed to record an entry activity. The CMS write itself was not affected."
            );
        }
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
    dependencies: [EntryDiffer, ActivityWriter, Logger]
});
