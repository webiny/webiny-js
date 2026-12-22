import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuWatchTransformer as TransformerAbstraction } from "./abstractions.js";
import { MenuStoredJson } from "~/api/domain/MenuStoredJson.js";
import type { NavigationMenuWatch } from "~/api/domain/NavigationMenuWatch.js";
import type { NavigationMenuWatchValues } from "~/api/domain/NavigationMenuWatch.js";

class NavigationMenuWatchTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuWatchValues>): NavigationMenuWatch {
        return {
            key: entry.values.key,
            values: MenuStoredJson.parse<string[]>(entry.values.valuesJson, "valuesJson", [])
        };
    }

    public toStorage(record: NavigationMenuWatch): NavigationMenuWatchValues {
        return {
            key: record.key,
            valuesJson: JSON.stringify(record.values)
        };
    }
}

export const NavigationMenuWatchTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuWatchTransformerImpl,
    dependencies: []
});
