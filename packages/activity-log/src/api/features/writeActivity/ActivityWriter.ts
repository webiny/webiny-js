import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { Changeset } from "~/api/domain/Changeset.js";
import { CorrelationId } from "~/api/domain/CorrelationId.js";
import { ActivityActor } from "~/api/domain/ActivityActor.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";
import { AppendActivityRecordUseCase } from "~/api/features/activityRecords/AppendActivityRecord/index.js";
import { ActivitySourceResolver } from "./abstractions.js";
import { ActivityWriter as Abstraction } from "./abstractions.js";

/**
 * The single place a record is written, and the single place a failure to write one is contained.
 *
 * Every recorder writes through this class, so the containment exists once: a second copy would be
 * a second chance to forget that a synchronous throw is not a rejection, or that a failed `Result`
 * still needs handling.
 */
class ActivityWriterImpl implements Abstraction.Interface {
    constructor(
        private readonly appendRecord: AppendActivityRecordUseCase.Interface,
        private readonly identityContext: IdentityContext.Interface,
        private readonly sourceResolver: ActivitySourceResolver.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async write(params: Abstraction.Params): Promise<ActivityRecord | null> {
        try {
            const input = this.toInput(params);
            const result = await this.appendRecord.execute(input);

            if (result.isFail()) {
                this.report(params, result.error);
                return null;
            }

            return result.value;
        } catch (error) {
            this.report(params, error);
            return null;
        }
    }

    private toInput(params: Abstraction.Params): ActivityRecordInput {
        const changeset = params.changeset ?? Changeset.empty();

        const source = this.sourceResolver.resolve();

        const input: ActivityRecordInput = {
            targetType: "cms-entry",
            targetId: params.target.id,
            revision: params.target.revision,
            timestamp: new Date().toISOString(),
            actor: (params.actor ?? this.resolveActor()).toDto(),
            action: params.action,
            source: source.toString(),
            correlationId: params.correlationId ?? CorrelationId.generate(),
            changeset: changeset.entries,
            truncated: changeset.truncated
        };

        if (params.subject) {
            input.subject = params.subject;
        }
        if (params.hasNote !== undefined) {
            input.hasNote = params.hasNote;
        }
        if (params.summaryPlan) {
            return params.summaryPlan.appliedTo(input);
        }

        return input;
    }

    /**
     * Without an actor from a domain fact, the actor is the identity making the request, never
     * anything carried on the entry.
     *
     * Every `*By` meta field on an entry can be set through the manage API, so an entry's own
     * account of who saved it is client-controlled and cannot underpin an audit trail.
     * `getIdentity()` never returns null: it falls back to an anonymous identity.
     */
    private resolveActor(): ActivityActor {
        return ActivityActor.fromIdentity(this.identityContext.getIdentity());
    }

    private report(params: Abstraction.Params, error: unknown): void {
        this.logger.error(
            { error, action: params.action, targetId: params.target.id },
            "[activity-log] Failed to write an activity record. The CMS write itself was not affected."
        );
    }
}

export const ActivityWriter = Abstraction.createImplementation({
    implementation: ActivityWriterImpl,
    dependencies: [AppendActivityRecordUseCase, IdentityContext, ActivitySourceResolver, Logger]
});
