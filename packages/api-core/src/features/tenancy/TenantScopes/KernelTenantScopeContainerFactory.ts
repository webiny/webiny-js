import type { Container } from "@webiny/di";
import { KernelExecution } from "@webiny/api-kernel-core";
import { RequestContainer } from "@webiny/api-kernel-core";
import { TenantScopeContainerFactory as Abstraction_ } from "./abstractions.js";
import { KernelTenantScopeContainer } from "./KernelTenantScopeContainer.js";

/**
 * Tenant scope containers of a kernel request: a child of the request container, with its own
 * nested `KernelExecution`, so a service of one scope throws when it is used in another.
 */
class KernelTenantScopeContainerFactoryImpl implements Abstraction_.Interface {
    constructor(
        private readonly requestContainer: Container,
        private readonly kernelExecution: KernelExecution.Interface | undefined
    ) {}

    create(tenantId: string): KernelTenantScopeContainer {
        const container = this.requestContainer.createChildContainer();
        // Everything that resolves "the current container" (the HTTP router, GraphQL resolvers,
        // task and websocket runners) resolves from the scope.
        container.registerInstance(RequestContainer, container);

        const execution = this.kernelExecution?.createNested(`tenant:${tenantId}`);
        if (execution) {
            container.registerInstance(KernelExecution, execution);
        }

        return new KernelTenantScopeContainer(container, execution);
    }
}

export const KernelTenantScopeContainerFactory = Abstraction_.createImplementation({
    implementation: KernelTenantScopeContainerFactoryImpl,
    dependencies: [RequestContainer, [KernelExecution, { optional: true }]]
});
