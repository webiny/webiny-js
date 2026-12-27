import { createAbstraction } from "@webiny/feature/api";
import type { Command } from "~/domain/transform/commands/Command.js";
import type { Commands } from "~/domain/transform/commands/Commands.js";
import type { PipelineLogger } from "~/features/PipelineLogger/index.js";

interface IBaseTransformContext<TRecord = unknown> {
    record: TRecord;
    readonly original: Readonly<TRecord>;
    readonly logger: PipelineLogger.Interface;
    replace(newRecord: TRecord): void;
    addCommand(command: Command): void;
    /* Drops every command this record emitted, and the ones it still emits. */
    blackhole(): void;
    readonly isBlackholed: boolean;
}

export namespace BaseTransformContext {
    export type Interface<TRecord = unknown> = IBaseTransformContext<TRecord>;
}

interface ICreateParams<TRecord> {
    record: TRecord;
}

interface ICreateResult<TRecord> {
    ctx: IBaseTransformContext<TRecord>;
    commands: Commands;
}

export interface IBaseTransformContextFactory {
    create<TRecord>(params: ICreateParams<TRecord>): ICreateResult<TRecord>;
}

export const BaseTransformContextFactory = createAbstraction<IBaseTransformContextFactory>(
    "DataPipeline/BaseTransformContextFactory"
);

export namespace BaseTransformContextFactory {
    export type Interface = IBaseTransformContextFactory;
    export type CreateParams<TRecord> = ICreateParams<TRecord>;
    export type CreateResult<TRecord> = ICreateResult<TRecord>;
}
