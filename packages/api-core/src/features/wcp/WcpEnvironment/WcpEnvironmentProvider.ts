import type { WcpEnvironment } from "@webiny/wcp";
import { Logger } from "~/features/logger/abstractions.js";
import { WcpEnvironmentLoader } from "./WcpEnvironmentLoader.js";
import { WcpEnvironmentProvider as Abstraction } from "./abstractions.js";

class WcpEnvironmentProviderImpl implements Abstraction.Interface {
    constructor(private logger: Logger.Interface) {}

    get(): Promise<WcpEnvironment | null> {
        return WcpEnvironmentLoader.load(this.logger);
    }
}

export const WcpEnvironmentProvider = Abstraction.createImplementation({
    implementation: WcpEnvironmentProviderImpl,
    dependencies: [Logger]
});
