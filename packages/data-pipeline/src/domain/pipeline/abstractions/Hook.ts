import { createAbstraction } from "@webiny/feature/api";

interface IHookRunParams {
    runId: string;
    mergeGroupId: string;
}

interface IHook {
    run(params: IHookRunParams): Promise<void>;
}

export const Hook = createAbstraction<IHook>("DataPipeline/Hook");

export namespace Hook {
    export type Interface = IHook;
    export type RunParams = IHookRunParams;
}
