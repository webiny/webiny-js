import type { WcpEnvironment } from "@webiny/wcp";
import { resolveWcpProjectEnvironment } from "~/features/wcp/resolveWcpProjectEnvironment.js";
import { WcpEnvironmentLoader } from "./WcpEnvironmentLoader.js";
import { WcpEnvironmentProvider as Abstraction } from "./abstractions.js";

// One loader per process, so the environment is looked up once and not once per request.
const loader = new WcpEnvironmentLoader(resolveWcpProjectEnvironment());

class WcpEnvironmentProviderImpl implements Abstraction.Interface {
    get(): Promise<WcpEnvironment | null> {
        return loader.load();
    }
}

export const WcpEnvironmentProvider = Abstraction.createImplementation({
    implementation: WcpEnvironmentProviderImpl,
    dependencies: []
});
