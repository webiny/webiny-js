import { SignInLinkPaths } from "~/admin/domain/SignInLinkPaths.js";
import type { SignInLinkPathDto } from "~/admin/domain/types.js";
import { SignInLinkPathRegistry as Abstraction } from "./abstractions.js";

// Registered as a singleton: one list for Admin's whole life, filled as extensions mount.
class MemorySignInLinkPathRegistryImpl implements Abstraction.Interface {
    private paths: SignInLinkPathDto[] = [...SignInLinkPaths.CONSENT_PAGES];

    add(path: SignInLinkPathDto): void {
        // Mounting the same extension twice adds it once.
        this.paths = this.paths.filter(existing => existing.path !== path.path);
        this.paths.push(path);
    }

    list(): SignInLinkPaths {
        return SignInLinkPaths.from(this.paths);
    }
}

export const MemorySignInLinkPathRegistry = Abstraction.createImplementation({
    implementation: MemorySignInLinkPathRegistryImpl,
    dependencies: []
});
