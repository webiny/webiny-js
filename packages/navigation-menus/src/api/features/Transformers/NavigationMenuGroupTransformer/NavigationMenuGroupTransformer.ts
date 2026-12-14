import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupTransformer as TransformerAbstraction } from "./abstractions.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupStorageInput } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupValues } from "~/api/domain/NavigationMenuGroup.js";

class NavigationMenuGroupTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuGroupValues>): NavigationMenuGroup {
        return {
            groupId: entry.values.groupId,
            rootMenuId: entry.values.rootMenuId,
            slug: entry.values.slug,
            duplicating: entry.values.duplicating ?? false,
            duplicateOf: entry.values.duplicateOf ?? undefined,
            duplicateTaskId: entry.values.duplicateTaskId ?? undefined
        };
    }

    /** undefined = not updated. */
    public toStorage(group: NavigationMenuGroupStorageInput): Partial<NavigationMenuGroupValues> {
        const values: Partial<NavigationMenuGroupValues> = {};

        if (group.groupId !== undefined) {
            values.groupId = group.groupId;
        }
        if (group.rootMenuId !== undefined) {
            values.rootMenuId = group.rootMenuId;
        }
        if (group.slug !== undefined) {
            values.slug = group.slug;
        }
        if (group.duplicating !== undefined) {
            values.duplicating = group.duplicating;
        }
        if (group.duplicateOf !== undefined) {
            values.duplicateOf = group.duplicateOf;
        }
        if (group.duplicateTaskId !== undefined) {
            values.duplicateTaskId = group.duplicateTaskId;
        }

        return values;
    }
}

export const NavigationMenuGroupTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuGroupTransformerImpl,
    dependencies: []
});
