import { Result } from "@webiny/feature/api";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { WatchRecordRepository } from "~/api/features/WatchRecords/abstractions.js";
import { GroupWatches as GroupWatchesAbstraction } from "./abstractions.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

class GroupWatchesImpl implements GroupWatchesAbstraction.Interface {
    constructor(
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly records: WatchRecordRepository.Interface
    ) {}

    async add(
        input: GroupWatchesAbstraction.Input
    ): Promise<Result<GroupWatchesAbstraction.Outcome, NavigationMenuPersistenceError>> {
        const { groupKey, ownerToken, watchIds } = input;

        const claimResult = await this.owners.update(
            groupKey,
            { heartbeatAt: new Date().toISOString() },
            ownerToken
        );
        if (claimResult.isFail()) {
            return Result.fail(claimResult.error);
        }
        if (!claimResult.value) {
            return Result.ok("released");
        }

        const watchedResult = await this.records.getWatchedIds(groupKey);
        if (watchedResult.isFail()) {
            return Result.fail(watchedResult.error);
        }
        const watched = watchedResult.value;
        const union = [...new Set([...watched, ...watchIds])];
        if (union.length > watched.length) {
            const savedResult = await this.records.saveWatchedIds(groupKey, union);
            if (savedResult.isFail()) {
                return Result.fail(savedResult.error);
            }
        }

        const namingResult = await this.records.listNaming(groupKey, watchIds);
        if (namingResult.isFail()) {
            return Result.fail(namingResult.error);
        }
        const naming = new Set(namingResult.value);
        const missing = watchIds.filter(watchId => !naming.has(watchId));
        if (missing.length === 0) {
            return Result.ok("done");
        }

        // The write clears the read cache, so `addGroup` does not reuse what `listNaming` read.
        const ownerResult = await this.owners.update(
            groupKey,
            { heartbeatAt: new Date().toISOString() },
            ownerToken
        );
        if (ownerResult.isFail()) {
            return Result.fail(ownerResult.error);
        }
        if (!ownerResult.value) {
            return Result.ok("released");
        }

        const addedResult = await this.records.addGroup(groupKey, missing);
        if (addedResult.isFail()) {
            return Result.fail(addedResult.error);
        }

        return Result.ok("done");
    }

    async settle(
        input: GroupWatchesAbstraction.SettleInput
    ): Promise<Result<GroupWatchesAbstraction.Outcome, NavigationMenuPersistenceError>> {
        const { groupKey, ownerToken, watchIds, remove } = input;

        const claimResult = await this.owners.update(
            groupKey,
            { heartbeatAt: new Date().toISOString() },
            ownerToken
        );
        if (claimResult.isFail()) {
            return Result.fail(claimResult.error);
        }
        if (!claimResult.value) {
            return Result.ok("released");
        }

        const watchedResult = await this.records.getWatchedIds(groupKey);
        if (watchedResult.isFail()) {
            return Result.fail(watchedResult.error);
        }
        const watched = watchedResult.value;
        const set = new Set(watchIds);

        const stale = watched.filter(watchId => !set.has(watchId));
        if (remove && stale.length > 0) {
            const removedResult = await this.records.removeGroup(groupKey, stale);
            if (removedResult.isFail()) {
                return Result.fail(removedResult.error);
            }

            const ownerResult = await this.owners.update(
                groupKey,
                { heartbeatAt: new Date().toISOString() },
                ownerToken
            );
            if (ownerResult.isFail()) {
                return Result.fail(ownerResult.error);
            }
            if (!ownerResult.value) {
                return Result.ok("released");
            }
        }

        const namingResult = await this.records.listNaming(groupKey, watched);
        if (namingResult.isFail()) {
            return Result.fail(namingResult.error);
        }
        const naming = new Set(namingResult.value);
        const missing = watchIds.filter(watchId => !naming.has(watchId));
        if (missing.length > 0) {
            // The write clears the read cache, so `addGroup` does not reuse what `listNaming` read.
            const ownerResult = await this.owners.update(
                groupKey,
                { heartbeatAt: new Date().toISOString() },
                ownerToken
            );
            if (ownerResult.isFail()) {
                return Result.fail(ownerResult.error);
            }
            if (!ownerResult.value) {
                return Result.ok("released");
            }

            const addedResult = await this.records.addGroup(groupKey, missing);
            if (addedResult.isFail()) {
                return Result.fail(addedResult.error);
            }
        }

        if (!remove) {
            return Result.ok("done");
        }

        const kept = [...new Set([...watchIds, ...namingResult.value])];
        const previous = new Set(watched);
        const unchanged =
            kept.length === watched.length && kept.every(watchId => previous.has(watchId));
        if (unchanged) {
            return Result.ok("done");
        }

        const ownerResult = await this.owners.update(
            groupKey,
            { heartbeatAt: new Date().toISOString() },
            ownerToken
        );
        if (ownerResult.isFail()) {
            return Result.fail(ownerResult.error);
        }
        if (!ownerResult.value) {
            return Result.ok("released");
        }

        const savedResult = await this.records.saveWatchedIds(groupKey, kept);
        if (savedResult.isFail()) {
            return Result.fail(savedResult.error);
        }

        return Result.ok("done");
    }
}

export const GroupWatches = GroupWatchesAbstraction.createImplementation({
    implementation: GroupWatchesImpl,
    dependencies: [GroupOwnerRepository, WatchRecordRepository]
});
