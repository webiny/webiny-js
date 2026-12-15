import { PageAfterUnpublishEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPageUnpublishedHandlerImpl implements PageAfterUnpublishEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterUnpublishEventHandler.Event): Promise<void> {
        const watchIds = WbPageWatchIds.event(event.payload.page);
        await this.watchTrigger.execute(watchIds);
    }
}

export const OnPageUnpublishedHandler = PageAfterUnpublishEventHandler.createImplementation({
    implementation: OnPageUnpublishedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
