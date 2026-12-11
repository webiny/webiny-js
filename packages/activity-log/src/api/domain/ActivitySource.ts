/**
 * Where a write came from: `task:<definition id>` inside a background task (`task` when the task
 * has no definition id), the identity's type (`admin`, `api-key`) for a signed-in caller, and
 * `system` for neither.
 *
 * Stored on every record as its string form, so the format is the contract readers see. This class
 * owns it, and the questions asked of it.
 */
export class ActivitySource {
    /** The identity type of a person signed in to the admin. */
    static readonly ADMIN = "admin";
    /** No person and no task: an internal write. */
    static readonly SYSTEM = "system";
    /** A background task, alone or as the prefix of `task:<definition id>`. */
    static readonly TASK = "task";
    static readonly TASK_PREFIX = `${ActivitySource.TASK}:`;

    private constructor(private readonly value: string) {}

    static from(raw: string): ActivitySource {
        return new ActivitySource(raw);
    }

    static system(): ActivitySource {
        return new ActivitySource(ActivitySource.SYSTEM);
    }

    static task(definitionId: string | undefined): ActivitySource {
        if (!definitionId) {
            return new ActivitySource(ActivitySource.TASK);
        }
        return new ActivitySource(`${ActivitySource.TASK_PREFIX}${definitionId}`);
    }

    static identity(type: string): ActivitySource {
        return new ActivitySource(type);
    }

    /**
     * A person in the admin. UI and scripts can't be told apart, since both send a JWT resolving to
     * the same identity type, so this excludes what it can: API keys, anonymous and system writes,
     * and background tasks, which covers bulk actions.
     */
    isInteractive(): boolean {
        return this.value === ActivitySource.ADMIN;
    }

    toString(): string {
        return this.value;
    }
}
