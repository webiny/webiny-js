import { PageAfterRestoreEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPageRestoredHandlerClass implements PageAfterRestoreEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterRestoreEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(WbPageWatchIds.event(event.payload.page));
    }
}

export const OnPageRestoredHandler = PageAfterRestoreEventHandler.createImplementation({
    implementation: OnPageRestoredHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
