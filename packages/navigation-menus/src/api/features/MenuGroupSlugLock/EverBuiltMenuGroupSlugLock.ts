import { Logger } from "@webiny/api-core/features/logger/index.js";
import { MenuGroupSlugLock as Abstraction } from "./abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";

class EverBuiltMenuGroupSlugLockImpl implements Abstraction.Interface {
    public constructor(
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async isLocked(groupId: string): Promise<boolean> {
        const owner = await this.owners.get(groupId);
        if (owner.isFail()) {
            this.logger.error(
                { error: owner.error, groupId },
                "Could not read the group owner; the slug counts as locked."
            );
            return true;
        }
        return owner.value?.everBuilt === true;
    }
}

export const EverBuiltMenuGroupSlugLock = Abstraction.createImplementation({
    implementation: EverBuiltMenuGroupSlugLockImpl,
    dependencies: [GroupOwnerRepository, Logger]
});
