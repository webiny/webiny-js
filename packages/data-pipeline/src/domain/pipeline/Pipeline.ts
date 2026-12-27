import type { Hook } from "./abstractions/Hook.js";
import type { Processor } from "./abstractions/Processor.js";
import type { Scanner } from "./abstractions/Scanner.js";
import type { Transformer } from "./abstractions/Transformer.js";
import type { Filter } from "./Filter.js";
import type { BaseTransformContext } from "~/features/TransformContext/abstractions.js";

export interface PipelineConfig<
    TRecord,
    TContext extends BaseTransformContext.Interface<TRecord>,
    TShard
> {
    readonly name: string;
    readonly scanner: Scanner.Interface<TRecord, TShard>;
    readonly processors: readonly Processor.Interface<any, any>[];
    readonly filters: readonly Filter<TRecord>[];
    readonly transformers: readonly Transformer.Interface<TContext>[];
    readonly beforeHooks: readonly Hook.BeforeInterface[];
    readonly afterHooks: readonly Hook.Interface[];
    readonly blackhole?: boolean;
}

export class Pipeline<
    TRecord = unknown,
    TContext extends BaseTransformContext.Interface<TRecord> =
        BaseTransformContext.Interface<TRecord>,
    TShard = unknown
> {
    public constructor(private readonly config: PipelineConfig<TRecord, TContext, TShard>) {
        Object.freeze(this);
    }

    public get name(): string {
        return this.config.name;
    }

    public get scanner(): Scanner.Interface<TRecord, TShard> {
        return this.config.scanner;
    }

    public get processors(): readonly Processor.Interface<any, any>[] {
        return this.config.processors;
    }

    public get beforeHooks(): readonly Hook.BeforeInterface[] {
        return this.config.beforeHooks;
    }

    public get afterHooks(): readonly Hook.Interface[] {
        return this.config.afterHooks;
    }

    public get transformerFns(): readonly Transformer.Interface<TContext>[] {
        return this.config.transformers;
    }

    public get hasFilter(): boolean {
        return this.config.filters.length > 0;
    }

    public get isBlackhole(): boolean {
        return this.config.blackhole === true;
    }

    public async accepts(record: TRecord): Promise<boolean> {
        for (const filter of this.config.filters) {
            if (!(await filter.check(record))) {
                return false;
            }
        }
        return true;
    }
}
