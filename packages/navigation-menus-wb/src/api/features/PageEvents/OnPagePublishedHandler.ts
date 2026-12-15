import { PageAfterPublishEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPagePublishedHandlerImpl implements PageAfterPublishEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterPublishEventHandler.Event): Promise<void> {
        const watchIds = WbPageWatchIds.event(event.payload.page);
        await this.watchTrigger.execute(watchIds);
    }
}

export const OnPagePublishedHandler = PageAfterPublishEventHandler.createImplementation({
    implementation: OnPagePublishedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
