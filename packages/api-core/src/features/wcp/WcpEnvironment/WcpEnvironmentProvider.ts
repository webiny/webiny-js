import { KernelInstance } from "@webiny/api-kernel-core";
import type { WcpEnvironment } from "@webiny/wcp";
import { Logger } from "~/features/logger/abstractions.js";
import { WcpEnvironmentLoader } from "./WcpEnvironmentLoader.js";
import { WcpEnvironmentProvider as Abstraction } from "./abstractions.js";

class WcpEnvironmentProviderImpl implements Abstraction.Interface {
    constructor(
        private logger: Logger.Interface,
        private kernel?: KernelInstance.Interface
    ) {}

    get(): Promise<WcpEnvironment | null> {
        return WcpEnvironmentLoader.load(this.logger, this.kernel);
    }
}

export const WcpEnvironmentProvider = Abstraction.createImplementation({
    implementation: WcpEnvironmentProviderImpl,
    dependencies: [Logger, [KernelInstance, { optional: true }]]
});
