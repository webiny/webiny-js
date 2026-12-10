import type { Container } from "@webiny/di";
import { KernelExecution } from "@webiny/api-kernel-core";
import { RequestContainer } from "@webiny/api-kernel-core";
import { FramedTenantContainerFactory as Abstraction_ } from "./abstractions.js";
import { KernelFramedTenantContainer } from "./KernelFramedTenantContainer.js";

/**
 * Tenant scope containers of a kernel request: a child of the request container, with its own
 * nested `KernelExecution`, so a service of one scope throws when it is used in another.
 */
class KernelFramedTenantContainerFactoryImpl implements Abstraction_.Interface {
    constructor(
        private readonly requestContainer: Container,
        private readonly kernelExecution: KernelExecution.Interface | undefined
    ) {}

    create(tenantId: string): KernelFramedTenantContainer {
        const container = this.requestContainer.createChildContainer();
        // Everything that resolves "the current container" (the HTTP router, GraphQL resolvers,
        // task and websocket runners) resolves from the scope.
        container.registerInstance(RequestContainer, container);

        const execution = this.kernelExecution?.createNested(`tenant:${tenantId}`);
        if (execution) {
            container.registerInstance(KernelExecution, execution);
        }

        return new KernelFramedTenantContainer(container, execution);
    }
}

export const KernelFramedTenantContainerFactory = Abstraction_.createImplementation({
    implementation: KernelFramedTenantContainerFactoryImpl,
    dependencies: [RequestContainer, [KernelExecution, { optional: true }]]
});
