/*
 * What a stored claim says: which process holds the task and, while a run of it is going on, on which
 * storage. A string, because a conditional write can't compare objects.
 */
export class TaskClaimHolder {
    private static readonly SEPARATOR = "|";

    private constructor(
        private readonly owner: string,
        private readonly storage: string | null
    ) {}

    /* Between two runs. */
    static idle(owner: string): TaskClaimHolder {
        return new TaskClaimHolder(owner, null);
    }

    static running(owner: string, storage: string): TaskClaimHolder {
        return new TaskClaimHolder(owner, storage);
    }

    static parse(value: string): TaskClaimHolder {
        const end = value.indexOf(TaskClaimHolder.SEPARATOR);
        if (end === -1) {
            return TaskClaimHolder.idle(value);
        }
        return new TaskClaimHolder(value.slice(0, end), value.slice(end + 1));
    }

    isRunning(): boolean {
        return this.storage !== null;
    }

    runsOn(storage: string): boolean {
        return this.storage === storage;
    }

    toString(): string {
        if (this.storage === null) {
            return this.owner;
        }
        return `${this.owner}${TaskClaimHolder.SEPARATOR}${this.storage}`;
    }
}
