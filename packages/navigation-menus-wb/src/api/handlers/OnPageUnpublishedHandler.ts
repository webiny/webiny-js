import { PageAfterUnpublishEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPageUnpublishedHandlerClass implements PageAfterUnpublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterUnpublishEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(WbPageWatchIds.event(event.payload.page));
    }
}

export const OnPageUnpublishedHandler = PageAfterUnpublishEventHandler.createImplementation({
    implementation: OnPageUnpublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
