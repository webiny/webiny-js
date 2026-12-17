import { createAbstraction } from "@webiny/feature/api";

export interface IScheduledPublishRun {
    run<T>(fn: () => Promise<T>): Promise<T>;
    isActive(): boolean;
}

export const ScheduledPublishRun = createAbstraction<IScheduledPublishRun>(
    "Workflows/ScheduledPublishRun"
);

export namespace ScheduledPublishRun {
    export type Interface = IScheduledPublishRun;
}
