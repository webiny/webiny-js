import { createAbstraction } from "@webiny/feature/api";

export interface IBuildTaskStatus {
    isActive(taskId: string): Promise<boolean>;
}

export const BuildTaskStatus = createAbstraction<IBuildTaskStatus>(
    "NavigationMenus/BuildTaskStatus"
);

export namespace BuildTaskStatus {
    export type Interface = IBuildTaskStatus;
}
