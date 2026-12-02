import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { NavigationMenuTransformer as TransformerAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type {
    NavigationMenu,
    NavigationMenuStatus,
    NavigationMenuStorageInput,
    NavigationMenuValues
} from "~/api/domain/NavigationMenu.js";

const STATUSES: NavigationMenuStatus[] = ["draft", "published", "unpublished"];

class NavigationMenuTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuValues>): NavigationMenu {
        const status = STATUSES.find(item => item === entry.status) ?? "draft";

        return {
            id: entry.id,
            menuId: entry.entryId,
            version: entry.version,
            status,
            locked: entry.locked,
            title: entry.values.title,
            language: entry.values.language || undefined,
            tree: this.parse<NavigationMenuNode[]>(entry.values.tree, "tree", []),
            settings: this.parse<Record<string, unknown>>(entry.values.settings, "settings", {}),
            systemStamp: entry.values.systemStamp || null,
            savedOn: entry.savedOn,
            createdOn: entry.createdOn,
            savedBy: {
                id: entry.savedBy.id,
                displayName: entry.savedBy.displayName,
                type: entry.savedBy.type
            },
            createdBy: {
                id: entry.createdBy.id,
                displayName: entry.createdBy.displayName,
                type: entry.createdBy.type
            }
        };
    }

    /** undefined = not updated, null = clear. */
    public toStorage(menu: NavigationMenuStorageInput): Partial<NavigationMenuValues> {
        const values: Partial<NavigationMenuValues> = {};

        if (menu.title !== undefined) {
            values.title = menu.title;
        }
        if (menu.language !== undefined) {
            values.language = menu.language;
        }
        if (menu.tree !== undefined) {
            values.tree = JSON.stringify(menu.tree);
        }
        if (menu.settings !== undefined) {
            values.settings = menu.settings === null ? null : JSON.stringify(menu.settings);
        }
        if (menu.systemStamp !== undefined) {
            values.systemStamp = menu.systemStamp;
        }

        return values;
    }

    private parse<T>(stored: string | null | undefined, field: string, fallback: T): T {
        if (!stored) {
            return fallback;
        }
        try {
            return JSON.parse(stored) as T;
        } catch (error) {
            throw new NavigationMenuPersistenceError(
                new Error(`Stored navigation menu "${field}" is not valid JSON.`, {
                    cause: error
                })
            );
        }
    }
}

export const NavigationMenuTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuTransformerImpl,
    dependencies: []
});
