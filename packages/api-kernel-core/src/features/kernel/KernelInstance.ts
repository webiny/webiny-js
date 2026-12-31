import { createAbstraction } from "@webiny/feature/api";

/*
 * Stands for one kernel: every container of that kernel resolves the same object, and another
 * kernel in the same process has its own. A process-wide cache uses it to keep a kernel from
 * waiting on a promise another one started: on Cloudflare each Durable Object has a kernel, and a
 * promise never settles once the object that started it is destroyed.
 */
export interface IKernelInstance {
    readonly id: symbol;
}

export const KernelInstance = createAbstraction<IKernelInstance>("KernelInstance");

export namespace KernelInstance {
    export type Interface = IKernelInstance;
}
