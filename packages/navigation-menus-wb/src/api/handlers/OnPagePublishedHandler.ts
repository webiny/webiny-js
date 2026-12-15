import { PageAfterPublishEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPagePublishedHandlerClass implements PageAfterPublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterPublishEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(WbPageWatchIds.event(event.payload.page));
    }
}

export const OnPagePublishedHandler = PageAfterPublishEventHandler.createImplementation({
    implementation: OnPagePublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
