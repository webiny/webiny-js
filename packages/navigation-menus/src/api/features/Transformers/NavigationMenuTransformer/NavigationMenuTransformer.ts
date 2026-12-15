import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { NavigationMenuTransformer as TransformerAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStatus } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuCreateStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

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

    public toCreateValues(menu: NavigationMenuCreateStorageInput): NavigationMenuValues {
        return { title: menu.title, ...this.toStorage(menu) };
    }

    public toUpdateValues(
        menu: NavigationMenuStorageInput,
        current: NavigationMenuValues
    ): NavigationMenuValues {
        return { ...current, ...this.toStorage(menu) };
    }

    private parse<T>(stored: string | null | undefined, field: string, fallback: T): T {
        if (!stored) {
            return fallback;
        }
        try {
            const parsed: T = JSON.parse(stored);
            return parsed;
        } catch (error) {
            const cause = new Error(`Stored navigation menu "${field}" is not valid JSON.`, {
                cause: error
            });
            throw new NavigationMenuPersistenceError(cause);
        }
    }
}

export const NavigationMenuTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuTransformerImpl,
    dependencies: []
});
