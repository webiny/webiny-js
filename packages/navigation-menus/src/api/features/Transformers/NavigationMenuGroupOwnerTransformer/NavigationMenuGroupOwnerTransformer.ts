import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupOwnerTransformer as TransformerAbstraction } from "./abstractions.js";
import type {
    NavigationMenuGroupOwner,
    NavigationMenuGroupOwnerStorageInput,
    NavigationMenuGroupOwnerValues
} from "~/api/domain/NavigationMenuGroupOwner.js";

class NavigationMenuGroupOwnerTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuGroupOwnerValues>): NavigationMenuGroupOwner {
        return {
            groupKey: entry.values.groupKey,
            ownerToken: entry.values.ownerToken || undefined,
            buildTaskId: entry.values.buildTaskId || undefined,
            heartbeatAt: entry.values.heartbeatAt || undefined,
            everBuilt: entry.values.everBuilt === true,
            slugConflict: entry.values.slugConflict === true,
            handledRequestId: entry.values.handledRequestId || undefined,
            stoppedRequestId: entry.values.stoppedRequestId || undefined,
            deletionsHandledAt: entry.values.deletionsHandledAt
                ? JSON.parse(entry.values.deletionsHandledAt)
                : {},
            buildErrors: entry.values.buildErrors ? JSON.parse(entry.values.buildErrors) : {},
            syncHandledAt: entry.values.syncHandledAt ? JSON.parse(entry.values.syncHandledAt) : {},
            syncErrors: entry.values.syncErrors ? JSON.parse(entry.values.syncErrors) : {}
        };
    }

    /** undefined = not updated, null = clear. */
    public toStorage(
        record: NavigationMenuGroupOwnerStorageInput
    ): Partial<NavigationMenuGroupOwnerValues> {
        const values: Partial<NavigationMenuGroupOwnerValues> = {};

        if (record.groupKey !== undefined) {
            values.groupKey = record.groupKey;
        }
        if (record.ownerToken !== undefined) {
            values.ownerToken = record.ownerToken;
        }
        if (record.buildTaskId !== undefined) {
            values.buildTaskId = record.buildTaskId;
        }
        if (record.heartbeatAt !== undefined) {
            values.heartbeatAt = record.heartbeatAt;
        }
        if (record.everBuilt !== undefined) {
            values.everBuilt = record.everBuilt;
        }
        if (record.slugConflict !== undefined) {
            values.slugConflict = record.slugConflict;
        }
        if (record.handledRequestId !== undefined) {
            values.handledRequestId = record.handledRequestId;
        }
        if (record.stoppedRequestId !== undefined) {
            values.stoppedRequestId = record.stoppedRequestId;
        }
        if (record.deletionsHandledAt !== undefined) {
            values.deletionsHandledAt = JSON.stringify(record.deletionsHandledAt);
        }
        if (record.buildErrors !== undefined) {
            values.buildErrors = JSON.stringify(record.buildErrors);
        }
        if (record.syncHandledAt !== undefined) {
            values.syncHandledAt = JSON.stringify(record.syncHandledAt);
        }
        if (record.syncErrors !== undefined) {
            values.syncErrors = JSON.stringify(record.syncErrors);
        }

        return values;
    }
}

export const NavigationMenuGroupOwnerTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuGroupOwnerTransformerImpl,
    dependencies: []
});
