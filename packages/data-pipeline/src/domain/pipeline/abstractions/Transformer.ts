import type { BaseTransformContext } from "~/features/TransformContext/abstractions.js";

export namespace Transformer {
    export type Interface<
        TContext extends BaseTransformContext.Interface<any> = BaseTransformContext.Interface
    > = (ctx: TContext) => void | Promise<void>;
}
