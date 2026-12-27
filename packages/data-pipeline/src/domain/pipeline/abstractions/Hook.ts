import { createAbstraction } from "@webiny/feature/api";

export interface IHookRunParams {
    runId: string;
    mergeGroupId: string;
}

export interface IHook {
    run(params: IHookRunParams): Promise<void>;
}

/*
 * A hook that runs before a scan can do its work in parts: it answers `repeat` while there is more to
 * do. The run can stop between two parts, and then the next run starts the hook again.
 */
export interface IBeforeHook {
    run(params: IHookRunParams): Promise<void | "repeat">;
}

export const Hook = createAbstraction<IHook>("DataPipeline/Hook");

export namespace Hook {
    export type Interface = IHook;
    export type BeforeInterface = IBeforeHook;
    export type RunParams = IHookRunParams;
}
