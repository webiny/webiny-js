import { BuildTaskStatus } from "@webiny/navigation-menus/api/features/BuildTaskStatus/abstractions.js";

/** Maps task id to active; a task not listed is inactive. */
export class FakeBuildTaskStatus implements BuildTaskStatus.Interface {
    public readonly active = new Map<string, boolean>();

    public async isActive(taskId: string): Promise<boolean> {
        return this.active.get(taskId) ?? false;
    }
}
