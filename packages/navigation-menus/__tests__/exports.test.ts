import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import * as publicApi from "~/exports/api/navigation-menus.js";

describe("navigation-menus public exports", () => {
    it("exposes exactly the public value exports", () => {
        expect(Object.keys(publicApi).sort()).toEqual(
            [
                "NavigationMenuNodeExtension",
                "NavigationNodeType",
                "isSafeMenuUrl",
                "NavigationMenuAfterCreateEventHandler",
                "NavigationMenuAfterUpdateEventHandler",
                "NavigationMenuAfterPublishEventHandler",
                "NavigationMenuAfterUnpublishEventHandler",
                "NavigationMenuAfterDeleteEventHandler",
                "NavigationMenuRevisionAfterDeleteEventHandler",
                "NavigationMenuGroupAfterSlugChangeEventHandler",
                "NavigationSettingsField",
                "NavigationSettingsAfterUpdateEventHandler",
                "validateUrlTemplate",
                "renderUrlTemplate",
                "NavigationMenuWatchTrigger"
            ].sort()
        );
    });
});
