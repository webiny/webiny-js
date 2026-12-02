import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuSettingsTransformer as TransformerAbstraction } from "./abstractions.js";
import type {
    NavigationMenuSettingsRecord,
    NavigationMenuSettingsValues,
    NavigationMenuSyncMode
} from "~/api/domain/NavigationMenuSettingsRecord.js";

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

    public toStorage(
        record: Partial<NavigationMenuSettingsRecord>
    ): Partial<NavigationMenuSettingsValues> {
        const values: Partial<NavigationMenuSettingsValues> = {};

        if ("menuId" in record) {
            values.menuId = record.menuId;
        }
        if ("groupId" in record) {
            values.groupId = record.groupId;
        }
        if ("source" in record) {
            values.source = record.source;
        }
        if ("syncMode" in record) {
            values.syncMode = record.syncMode;
        }
        if ("editorWatchIds" in record) {
            values.editorWatchIds = record.editorWatchIds;
        }
        if ("clonedSourceHash" in record) {
            values.clonedSourceHash = record.clonedSourceHash;
        }
        if ("adoptRequestedAt" in record) {
            values.adoptRequestedAt = record.adoptRequestedAt;
        }

        return values;
    }
}

export const NavigationMenuSettingsTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuSettingsTransformerImpl,
    dependencies: []
});
