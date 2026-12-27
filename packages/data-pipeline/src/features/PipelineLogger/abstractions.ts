import { createAbstraction } from "@webiny/feature/api";

/* A subset of api-core's `Logger`, so that one can be registered here as it is. */
export interface IPipelineLogger {
    debug(message: string, ...args: unknown[]): void;
    info(message: string, ...args: unknown[]): void;
    warn(message: string, ...args: unknown[]): void;
    error(message: string, ...args: unknown[]): void;
}

export const PipelineLogger = createAbstraction<IPipelineLogger>("DataPipeline/PipelineLogger");

export namespace PipelineLogger {
    export type Interface = IPipelineLogger;
}
