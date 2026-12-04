import { PageAfterRestoreEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { getPageWatchIds } from "~/api/domain/getPageWatchIds.js";

class OnPageRestoredHandlerClass implements PageAfterRestoreEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterRestoreEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(getPageWatchIds(event.payload.page));
    }
}

export const OnPageRestoredHandler = PageAfterRestoreEventHandler.createImplementation({
    implementation: OnPageRestoredHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
