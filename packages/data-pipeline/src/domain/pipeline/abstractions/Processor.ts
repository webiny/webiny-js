import { createAbstraction } from "@webiny/feature/api";
import type { Commands } from "~/domain/transform/commands/Commands.js";
import type { BaseTransformContext } from "~/features/TransformContext/abstractions.js";

interface IAfterShardContext {
    segment: number;
    totalSegments: number;
}

export interface IProcessor<
    TBaseContext extends BaseTransformContext.Interface<any> = BaseTransformContext.Interface,
    TSlice = Record<string, never>
> {
    extendContext?(base: TBaseContext): TSlice;
    onEnd?(ctx: TBaseContext & TSlice): void | Promise<void>;
    /*
     * Writes one batch: the commands of the pipelines this processor belongs to. `commands.get(key)`
     * claims that key, and the runner warns about unclaimed ones. A continued run can repeat its last
     * batch, so writing it twice must be safe.
     */
    execute(commands: Commands): Promise<void>;
    /* Runs once a shard is finished, which can be in a later run than the one that started it. */
    afterShard?(ctx: IAfterShardContext): void | Promise<void>;
}

export const Processor = createAbstraction<IProcessor<any, any>>("DataPipeline/Processor");

export namespace Processor {
    export type Interface<
        TBaseContext extends BaseTransformContext.Interface<any> = BaseTransformContext.Interface,
        TSlice = Record<string, never>
    > = IProcessor<TBaseContext, TSlice>;
    export type AfterShardContext = IAfterShardContext;
}
