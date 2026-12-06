import { PageAfterPublishEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { getPageWatchIds } from "~/api/domain/getPageWatchIds.js";

class OnPagePublishedHandlerClass implements PageAfterPublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterPublishEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(getPageWatchIds(event.payload.page));
    }
}

export const OnPagePublishedHandler = PageAfterPublishEventHandler.createImplementation({
    implementation: OnPagePublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
