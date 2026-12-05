import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";

/** Maps task id to active; a task not listed is inactive. */
export class FakeBuildTaskStatus implements BuildTaskStatus.Interface {
    public readonly active = new Map<string, boolean>();

    /** The task ids of every `listActive` call. */
    public readonly listActiveCalls: string[][] = [];

    public async isActive(taskId: string): Promise<boolean> {
        return this.active.get(taskId) ?? false;
    }

    public async listActive(taskIds: string[]): Promise<Set<string>> {
        this.listActiveCalls.push(taskIds);
        return new Set(taskIds.filter(taskId => this.active.get(taskId) ?? false));
    }
}
