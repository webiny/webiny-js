import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupRequestTransformer as TransformerAbstraction } from "./abstractions.js";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestStorageInput } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestValues } from "~/api/domain/NavigationMenuGroupRequest.js";

class NavigationMenuGroupRequestTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(
        entry: CmsEntry<NavigationMenuGroupRequestValues>
    ): NavigationMenuGroupRequest {
        let deletedMenuIds: NavigationMenuGroupRequest["deletedMenuIds"] = {};
        if (entry.values.deletedMenuIds) {
            deletedMenuIds = JSON.parse(entry.values.deletedMenuIds);
        }
        let touchedMenuIds: NavigationMenuGroupRequest["touchedMenuIds"] = {};
        if (entry.values.touchedMenuIds) {
            touchedMenuIds = JSON.parse(entry.values.touchedMenuIds);
        }
        let syncRequestedAt: NavigationMenuGroupRequest["syncRequestedAt"] = {};
        if (entry.values.syncRequestedAt) {
            syncRequestedAt = JSON.parse(entry.values.syncRequestedAt);
        }
        let syncSuggestedAt: NavigationMenuGroupRequest["syncSuggestedAt"] = {};
        if (entry.values.syncSuggestedAt) {
            syncSuggestedAt = JSON.parse(entry.values.syncSuggestedAt);
        }

        return {
            groupKey: entry.values.groupKey,
            requestId: entry.values.requestId || "",
            deletedMenuIds,
            touchedMenuIds,
            syncRequestedAt,
            syncSuggestedAt
        };
    }

    /** undefined = not updated. */
    public toStorage(
        record: NavigationMenuGroupRequestStorageInput
    ): Partial<NavigationMenuGroupRequestValues> {
        const values: Partial<NavigationMenuGroupRequestValues> = {};

        if (record.groupKey !== undefined) {
            values.groupKey = record.groupKey;
        }
        if (record.requestId !== undefined) {
            values.requestId = record.requestId;
        }
        if (record.deletedMenuIds !== undefined) {
            values.deletedMenuIds = JSON.stringify(record.deletedMenuIds);
        }
        if (record.touchedMenuIds !== undefined) {
            values.touchedMenuIds = JSON.stringify(record.touchedMenuIds);
        }
        if (record.syncRequestedAt !== undefined) {
            values.syncRequestedAt = JSON.stringify(record.syncRequestedAt);
        }
        if (record.syncSuggestedAt !== undefined) {
            values.syncSuggestedAt = JSON.stringify(record.syncSuggestedAt);
        }

        return values;
    }
}

export const NavigationMenuGroupRequestTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuGroupRequestTransformerImpl,
    dependencies: []
});
