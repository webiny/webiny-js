import type { Container } from "@webiny/di";
import type { Constructor } from "@webiny/di";
import { RequestContainer } from "@webiny/api-kernel-core";
import type { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandlerResolver } from "@webiny/api-core/features/ai/index.js";

/**
 * Builds a tool's handler with the tenant scope's container. api-core owns the port
 * (`AiSdkToolHandlerResolver`) and says nothing about containers; this is the adapter that knows
 * the kernel's `RequestContainer`, so it lives in the composition layer.
 */
class ContainerAiSdkToolHandlerResolverImpl implements AiSdkToolHandlerResolver.Interface {
    constructor(private readonly container: Container) {}

    resolve<TInput>(
        handler: Constructor<AiSdkToolHandler.Interface<TInput>>
    ): AiSdkToolHandler.Interface<TInput> {
        /*
         * `resolveImplementation` builds the class from its own dependency metadata and runs it
         * through the normal resolution path, so decorators registered against the handler still
         * apply. It deliberately ignores registrations, which is what we want here: the tool names
         * the class directly and nothing registers handlers against an abstraction.
         */
        return this.container.resolveImplementation(handler);
    }
}

export const ContainerAiSdkToolHandlerResolver = AiSdkToolHandlerResolver.createImplementation({
    implementation: ContainerAiSdkToolHandlerResolverImpl,
    dependencies: [RequestContainer]
});
