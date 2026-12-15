import { PageAfterTrashEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPageTrashedHandlerClass implements PageAfterTrashEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterTrashEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(WbPageWatchIds.event(event.payload.page));
    }
}

export const OnPageTrashedHandler = PageAfterTrashEventHandler.createImplementation({
    implementation: OnPageTrashedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
