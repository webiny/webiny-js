import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupTransformer as TransformerAbstraction } from "./abstractions.js";
import type {
    NavigationMenuGroup,
    NavigationMenuGroupStorageInput,
    NavigationMenuGroupValues
} from "~/api/domain/NavigationMenuGroup.js";

class NavigationMenuGroupTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuGroupValues>): NavigationMenuGroup {
        return {
            groupId: entry.values.groupId,
            rootMenuId: entry.values.rootMenuId,
            slug: entry.values.slug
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

        return values;
    }
}

export const NavigationMenuGroupTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuGroupTransformerImpl,
    dependencies: []
});
