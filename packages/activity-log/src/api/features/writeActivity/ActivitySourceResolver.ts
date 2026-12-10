import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TaskExecutionContext } from "@webiny/background-tasks/api/features/TaskExecutionContext/index.js";
import { ActivitySourceResolver as Abstraction } from "./abstractions.js";

/**
 * Where a write came from.
 *
 * The identity alone cannot tell. Background tasks and scheduled actions run as the person who
 * started them, so a scheduled publish and a hand-clicked publish arrive with the same identity.
 * The running task tells them apart: the task runner fills `TaskExecutionContext` before a task
 * runs and clears it afterwards.
 *
 * The task context is optional: a project without background tasks must still be able to record.
 * Its getters throw when no task is running, which is the ordinary case in the GraphQL Lambda.
 */
class ActivitySourceResolverImpl implements Abstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly taskContext?: TaskExecutionContext.Interface
    ) {}

    resolve(): string {
        const taskSource = this.resolveTaskSource();
        if (taskSource) {
            return taskSource;
        }

        const identity = this.identityContext.getIdentity();
        if (identity.isAnonymous()) {
            // No person and no task: an internal write.
            return "system";
        }

        // "admin" for people signed in to the admin, "api-key" for tokens.
        return identity.type;
    }

    private resolveTaskSource(): string | null {
        if (!this.taskContext) {
            return null;
        }

        try {
            const definitionId = this.taskContext.store.getTask().definitionId;
            if (!definitionId) {
                return "task";
            }
            return `task:${definitionId}`;
        } catch {
            // No task is running: the getters throw rather than return undefined.
            return null;
        }
    }
}

export const ActivitySourceResolver = Abstraction.createImplementation({
    implementation: ActivitySourceResolverImpl,
    dependencies: [IdentityContext, [TaskExecutionContext, { optional: true }]]
});
