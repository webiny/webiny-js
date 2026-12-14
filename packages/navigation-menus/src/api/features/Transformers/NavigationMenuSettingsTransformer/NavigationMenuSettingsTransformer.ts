import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuSettingsTransformer as TransformerAbstraction } from "./abstractions.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsValues } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";

const SYNC_MODES: NavigationMenuSyncMode[] = [
    "manual",
    "draft",
    "publish",
    "publishWhenTranslated"
];

class NavigationMenuSettingsTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(
        entry: CmsEntry<NavigationMenuSettingsValues>
    ): NavigationMenuSettingsRecord {
        return {
            menuId: entry.values.menuId,
            groupId: entry.values.groupId,
            source: entry.values.source || undefined,
            syncMode: SYNC_MODES.find(mode => mode === entry.values.syncMode),
            editorWatchIds: entry.values.editorWatchIds || [],
            clonedSourceHash: entry.values.clonedSourceHash || undefined,
            adoptRequestedAt: entry.values.adoptRequestedAt || undefined
        };
    }

    /** undefined = not updated, null = clear. */
    public toStorage(
        record: NavigationMenuSettingsStorageInput
    ): Partial<NavigationMenuSettingsValues> {
        const values: Partial<NavigationMenuSettingsValues> = {};

        if (record.menuId !== undefined) {
            values.menuId = record.menuId;
        }
        if (record.groupId !== undefined) {
            values.groupId = record.groupId;
        }
        if (record.source !== undefined) {
            values.source = record.source;
        }
        if (record.syncMode !== undefined) {
            values.syncMode = record.syncMode;
        }
        if (record.editorWatchIds !== undefined) {
            values.editorWatchIds = record.editorWatchIds;
        }
        if (record.clonedSourceHash !== undefined) {
            values.clonedSourceHash = record.clonedSourceHash;
        }
        if (record.adoptRequestedAt !== undefined) {
            values.adoptRequestedAt = record.adoptRequestedAt;
        }

        return values;
    }
}

export const NavigationMenuSettingsTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuSettingsTransformerImpl,
    dependencies: []
});
