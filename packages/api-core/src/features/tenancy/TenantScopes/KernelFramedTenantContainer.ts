import type { Container } from "@webiny/di";
import type { KernelExecution } from "@webiny/api-kernel-core";
import type { FramedTenantContainerFactory } from "./abstractions.js";

/** A tenant scope's container and its nested kernel execution, if the request runs in one. */
export class KernelFramedTenantContainer
    implements FramedTenantContainerFactory.FramedTenantContainer
{
    constructor(
        public readonly container: Container,
        private readonly execution: KernelExecution.Nested | undefined
    ) {}

    /** Outside a kernel execution (a test's bare container), just runs `cb`. */
    runInFrame<T>(cb: () => T): T {
        return this.execution ? this.execution.run(cb) : cb();
    }
}
