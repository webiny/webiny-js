import { Container } from "@webiny/di";
import { KernelConfig, RootContainerFactory } from "./abstractions.js";
import { KernelExecutionId } from "./KernelExecutionId.js";
import { KernelInstance } from "./KernelInstance.js";
import { DefaultKernelExecutionId } from "./DefaultKernelExecutionId.js";
import { KernelExecutionScope } from "./KernelExecutionScope.js";
import { DefaultInputChainRunner } from "./DefaultInputChainRunner.js";

class RootContainerFactoryImpl implements RootContainerFactory.Interface {
    // The build, not the container: executions that arrive while `root` runs wait for the finished root.
    private root: Promise<Container> | null = null;

    constructor(
        private config: KernelConfig.Interface,
        private scope: KernelExecutionScope.Interface
    ) {}

    get(): Promise<Container> {
        if (!this.root) {
            this.root = this.build().catch(error => {
                // A failed build is forgotten, so the next execution of a warm process builds again.
                this.root = null;
                throw error;
            });
        }
        return this.root;
    }

    private async build(): Promise<Container> {
        const container = new Container();

        // Registered first, so everything `root` registers can depend on it.
        container.registerInstance(KernelExecutionId, new DefaultKernelExecutionId(this.scope));
        container.registerInstance(KernelInstance, { id: Symbol("Kernel") });
        // Registered before `root` runs, so `root` can decorate it.
        container.register(DefaultInputChainRunner);

        await this.config.root(container);
        return container;
    }
}

export const DefaultRootContainerFactory = RootContainerFactory.createImplementation({
    implementation: RootContainerFactoryImpl,
    dependencies: [KernelConfig, KernelExecutionScope]
});
