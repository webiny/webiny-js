import { MenuGroupSlugLock as Abstraction } from "./abstractions.js";

class UnlockedMenuGroupSlugLockImpl implements Abstraction.Interface {
    async isLocked(): Promise<boolean> {
        return false;
    }
}

export const UnlockedMenuGroupSlugLock = Abstraction.createImplementation({
    implementation: UnlockedMenuGroupSlugLockImpl,
    dependencies: []
});
