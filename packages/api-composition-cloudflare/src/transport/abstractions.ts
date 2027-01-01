import { createAbstraction } from "@webiny/feature/api";
import type { InputHandler } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import type { WorkerHttpInput } from "./WorkerHttpInput.js";

export interface IWorkerHttpInputHandler extends InputHandler.Interface<
    WorkerHttpInput,
    IHttpResponse
> {}

export const WorkerHttpInputHandler =
    createAbstraction<IWorkerHttpInputHandler>("WorkerHttpInputHandler");

export namespace WorkerHttpInputHandler {
    export type Interface = IWorkerHttpInputHandler;
}
