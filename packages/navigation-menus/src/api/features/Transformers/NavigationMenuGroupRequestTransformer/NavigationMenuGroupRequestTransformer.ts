import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupRequestTransformer as TransformerAbstraction } from "./abstractions.js";
import type {
    NavigationMenuGroupRequest,
    NavigationMenuGroupRequestStorageInput,
    NavigationMenuGroupRequestValues
} from "~/api/domain/NavigationMenuGroupRequest.js";

class NavigationMenuGroupRequestTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(
        entry: CmsEntry<NavigationMenuGroupRequestValues>
    ): NavigationMenuGroupRequest {
        return {
            groupKey: entry.values.groupKey,
            requestId: entry.values.requestId || "",
            deletedMenuIds: entry.values.deletedMenuIds
                ? JSON.parse(entry.values.deletedMenuIds)
                : {},
            touchedMenuIds: entry.values.touchedMenuIds
                ? JSON.parse(entry.values.touchedMenuIds)
                : {},
            syncRequestedAt: entry.values.syncRequestedAt
                ? JSON.parse(entry.values.syncRequestedAt)
                : {},
            syncSuggestedAt: entry.values.syncSuggestedAt
                ? JSON.parse(entry.values.syncSuggestedAt)
                : {}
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
