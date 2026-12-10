import { createFeature } from "@webiny/feature/admin";
import { SignInLinkPathRegistry as Abstraction } from "./abstractions.js";
import { MemorySignInLinkPathRegistry } from "./MemorySignInLinkPathRegistry.js";

export const SignInLinkPathsFeature = createFeature({
    name: "OAuth/SignInLinkPaths",
    register(container) {
        container.register(MemorySignInLinkPathRegistry).inSingletonScope();
    },
    resolve(container) {
        return {
            registry: container.resolve(Abstraction)
        };
    }
});
