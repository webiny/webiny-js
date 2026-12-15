import { PageAfterTrashEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPageTrashedHandlerImpl implements PageAfterTrashEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterTrashEventHandler.Event): Promise<void> {
        const watchIds = WbPageWatchIds.event(event.payload.page);
        await this.watchTrigger.execute(watchIds);
    }
}

export const OnPageTrashedHandler = PageAfterTrashEventHandler.createImplementation({
    implementation: OnPageTrashedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
