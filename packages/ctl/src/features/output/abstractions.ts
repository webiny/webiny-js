import { createAbstraction } from "@webiny/feature/api";
import type { CtlError } from "~/domain/errors.js";

/**
 * What the CLI prints. A command's result is JSON on stdout; errors are JSON on stderr. Notices
 * (what to open, which code to enter) go to stderr too: a sentence when a person is watching, a
 * JSON line when an agent is.
 */
export interface IOutput {
    result(data: unknown): void;
    error(error: CtlError<any>): void;
    notice(message: string, data?: Record<string, unknown>): void;
}

export const Output = createAbstraction<IOutput>("Ctl/Output");

export namespace Output {
    export type Interface = IOutput;
}
