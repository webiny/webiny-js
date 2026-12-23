import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupOwnerTransformer as TransformerAbstraction } from "./abstractions.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerStorageInput } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerValues } from "~/api/domain/NavigationMenuGroupOwner.js";
import { MenuStoredJson } from "~/api/domain/MenuStoredJson.js";

class NavigationMenuGroupOwnerTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuGroupOwnerValues>): NavigationMenuGroupOwner {
        const deletionsHandledAt = MenuStoredJson.parse<
            NavigationMenuGroupOwner["deletionsHandledAt"]
        >(entry.values.deletionsHandledAt, "deletionsHandledAt", {});
        const buildErrors = MenuStoredJson.parse<NavigationMenuGroupOwner["buildErrors"]>(
            entry.values.buildErrors,
            "buildErrors",
            {}
        );
        const syncHandledAt = MenuStoredJson.parse<NavigationMenuGroupOwner["syncHandledAt"]>(
            entry.values.syncHandledAt,
            "syncHandledAt",
            {}
        );
        const syncErrors = MenuStoredJson.parse<NavigationMenuGroupOwner["syncErrors"]>(
            entry.values.syncErrors,
            "syncErrors",
            {}
        );

        return {
            groupKey: entry.values.groupKey,
            ownerToken: entry.values.ownerToken || undefined,
            buildTaskId: entry.values.buildTaskId || undefined,
            heartbeatAt: entry.values.heartbeatAt || undefined,
            everBuilt: entry.values.everBuilt === true,
            slugConflict: entry.values.slugConflict === true,
            handledRequestId: entry.values.handledRequestId || undefined,
            stoppedRequestId: entry.values.stoppedRequestId || undefined,
            deletionsHandledAt,
            buildErrors,
            syncHandledAt,
            syncErrors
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
