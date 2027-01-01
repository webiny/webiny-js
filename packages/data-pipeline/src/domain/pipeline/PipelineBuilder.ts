import type { Hook } from "./abstractions/Hook.js";
import type { Processor } from "./abstractions/Processor.js";
import type { Scanner } from "./abstractions/Scanner.js";
import type { Transformer } from "./abstractions/Transformer.js";
import type { Filter } from "./Filter.js";
import { Pipeline } from "./Pipeline.js";
import type { BaseTransformContext } from "~/features/TransformContext/abstractions.js";

export interface PipelineBuilderConfig<TRecord, TShard> {
    name: string;
    scanner: Scanner.Interface<TRecord, TShard>;
    processors: readonly Processor.Interface<any, any>[];
}

export class PipelineBuilder<
    TRecord = unknown,
    TContext extends BaseTransformContext.Interface<TRecord> =
        BaseTransformContext.Interface<TRecord>,
    TShard = unknown
> {
    private readonly filters: Filter<TRecord>[] = [];
    private readonly transformers: Transformer.Interface<TContext>[] = [];
    private readonly beforeHooks: Hook.BeforeInterface[] = [];
    private readonly afterHooks: Hook.Interface[] = [];
    private blackholeCommands = false;

    public constructor(private readonly config: PipelineBuilderConfig<TRecord, TShard>) {
        if (config.name.trim().length === 0) {
            throw new Error("PipelineBuilder: `name` is required and must be non-empty.");
        }
    }

    public filter(filter: Filter<TRecord>): this {
        this.filters.push(filter);
        return this;
    }

    public use(
        transformer: Transformer.Interface<TContext> | readonly Transformer.Interface<TContext>[]
    ): this {
        if (typeof transformer === "function") {
            this.transformers.push(transformer);
        } else {
            this.transformers.push(...transformer);
        }
        return this;
    }

    public beforeExecuteCommands(hook: Hook.BeforeInterface): this {
        this.beforeHooks.push(hook);
        return this;
    }

    public afterExecuteCommands(hook: Hook.Interface): this {
        this.afterHooks.push(hook);
        return this;
    }

    /* Filters and transformers still run, but nothing this pipeline's records emit is written. */
    public blackhole(condition?: () => boolean): this {
        if (condition === undefined || condition()) {
            this.blackholeCommands = true;
        }
        return this;
    }

    public build(): Pipeline<TRecord, TContext, TShard> {
        return new Pipeline<TRecord, TContext, TShard>({
            name: this.config.name,
            scanner: this.config.scanner,
            processors: this.config.processors,
            filters: [...this.filters],
            transformers: [...this.transformers],
            beforeHooks: [...this.beforeHooks],
            afterHooks: [...this.afterHooks],
            blackhole: this.blackholeCommands
        });
    }
}
