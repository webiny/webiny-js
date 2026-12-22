import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuTransformer as TransformerAbstraction } from "./abstractions.js";
import { MenuStoredJson } from "~/api/domain/MenuStoredJson.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { StoredNavigationMenuNode } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStatus } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuCreateStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

const STATUSES: NavigationMenuStatus[] = ["draft", "published", "unpublished"];

class NavigationMenuTransformerImpl implements TransformerAbstraction.Interface {
    public toStoredMenu(entry: CmsEntry<NavigationMenuValues>): StoredNavigationMenu {
        const status = STATUSES.find(item => item === entry.status) ?? "draft";
        const nodes = MenuStoredJson.parse<StoredNavigationMenuNode[]>(
            entry.values.nodes,
            "nodes",
            []
        );
        const settings = MenuStoredJson.parse<Record<string, unknown>>(
            entry.values.settings,
            "settings",
            {}
        );

        return {
            id: entry.id,
            menuId: entry.entryId,
            version: entry.version,
            status,
            locked: entry.locked,
            title: entry.values.title,
            language: entry.values.language || undefined,
            nodes,
            settings,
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

    public fromStorage(entry: CmsEntry<NavigationMenuValues>): NavigationMenu {
        const stored = this.toStoredMenu(entry);
        const result = StoredMenuReader.toMenu(stored);
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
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
        if (menu.nodes !== undefined) {
            values.nodes = JSON.stringify(menu.nodes);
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
}

export const NavigationMenuTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuTransformerImpl,
    dependencies: []
});
