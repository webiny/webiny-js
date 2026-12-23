import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupRequestTransformer as TransformerAbstraction } from "./abstractions.js";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestStorageInput } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestValues } from "~/api/domain/NavigationMenuGroupRequest.js";
import { MenuStoredJson } from "~/api/domain/MenuStoredJson.js";

class NavigationMenuGroupRequestTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(
        entry: CmsEntry<NavigationMenuGroupRequestValues>
    ): NavigationMenuGroupRequest {
        const deletedMenuIds = MenuStoredJson.parse<NavigationMenuGroupRequest["deletedMenuIds"]>(
            entry.values.deletedMenuIds,
            "deletedMenuIds",
            {}
        );
        const touchedMenuIds = MenuStoredJson.parse<NavigationMenuGroupRequest["touchedMenuIds"]>(
            entry.values.touchedMenuIds,
            "touchedMenuIds",
            {}
        );
        const syncRequestedAt = MenuStoredJson.parse<NavigationMenuGroupRequest["syncRequestedAt"]>(
            entry.values.syncRequestedAt,
            "syncRequestedAt",
            {}
        );
        const syncSuggestedAt = MenuStoredJson.parse<NavigationMenuGroupRequest["syncSuggestedAt"]>(
            entry.values.syncSuggestedAt,
            "syncSuggestedAt",
            {}
        );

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
