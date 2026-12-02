import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { NavigationMenuTransformer as TransformerAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type {
    NavigationMenu,
    NavigationMenuStatus,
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

    public toStorage(menu: Partial<NavigationMenu>): Partial<NavigationMenuValues> {
        const values: Partial<NavigationMenuValues> = {};

        if ("title" in menu) {
            values.title = menu.title;
        }
        if ("language" in menu) {
            values.language = menu.language;
        }
        if ("tree" in menu) {
            values.tree = JSON.stringify(menu.tree);
        }
        if ("settings" in menu) {
            values.settings = JSON.stringify(menu.settings);
        }
        if ("systemStamp" in menu) {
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
