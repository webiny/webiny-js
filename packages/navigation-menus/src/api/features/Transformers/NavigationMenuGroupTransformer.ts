import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuGroupTransformer as TransformerAbstraction } from "./abstractions.js";
import type {
    NavigationMenuGroup,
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

    public toStorage(group: Partial<NavigationMenuGroup>): Partial<NavigationMenuGroupValues> {
        const values: Partial<NavigationMenuGroupValues> = {};

        if ("groupId" in group) {
            values.groupId = group.groupId;
        }
        if ("rootMenuId" in group) {
            values.rootMenuId = group.rootMenuId;
        }
        if ("slug" in group) {
            values.slug = group.slug;
        }

        return values;
    }
}

export const NavigationMenuGroupTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuGroupTransformerImpl,
    dependencies: []
});
