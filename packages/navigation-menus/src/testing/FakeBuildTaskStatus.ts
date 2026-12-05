import { Result } from "@webiny/feature/api";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";

/** Maps task id to active; a task not listed is inactive. */
export class FakeBuildTaskStatus implements BuildTaskStatus.Interface {
    public readonly active = new Map<string, boolean>();

    /** The task ids of every `listActive` call. */
    public readonly listActiveCalls: string[][] = [];

    /** When set, `listActive` fails with it. */
    public listActiveError: Error | null = null;

    public async isActive(taskId: string): Promise<boolean> {
        return this.active.get(taskId) ?? false;
    }

    public async listActive(taskIds: string[]): Promise<Result<Set<string>, Error>> {
        this.listActiveCalls.push(taskIds);
        if (this.listActiveError) {
            return Result.fail(this.listActiveError);
        }
        return Result.ok(new Set(taskIds.filter(taskId => this.active.get(taskId) ?? false)));
    }
}
