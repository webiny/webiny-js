import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";

export interface IBuildTaskStatus {
    isActive(taskId: string): Promise<boolean>;
    /** One batched read: the ids of the given tasks that are pending or running. */
    listActive(taskIds: string[]): Promise<Result<Set<string>, Error>>;
}

export const BuildTaskStatus = createAbstraction<IBuildTaskStatus>(
    "NavigationMenus/BuildTaskStatus"
);

export namespace BuildTaskStatus {
    export type Interface = IBuildTaskStatus;
}
