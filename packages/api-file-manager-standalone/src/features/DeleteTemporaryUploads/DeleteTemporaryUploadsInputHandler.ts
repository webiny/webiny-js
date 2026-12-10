import { createAbstraction } from "@webiny/feature/api";
import type { InputHandler } from "@webiny/api-kernel-core";
import type { IDeleteTemporaryUploadsEvent } from "./DeleteTemporaryUploadsInputType.js";

export interface IDeleteTemporaryUploadsInputHandler extends InputHandler.Interface<
    IDeleteTemporaryUploadsEvent,
    void
> {}

export const DeleteTemporaryUploadsInputHandler =
    createAbstraction<IDeleteTemporaryUploadsInputHandler>("DeleteTemporaryUploadsInputHandler");

export namespace DeleteTemporaryUploadsInputHandler {
    export type Interface = IDeleteTemporaryUploadsInputHandler;
}
