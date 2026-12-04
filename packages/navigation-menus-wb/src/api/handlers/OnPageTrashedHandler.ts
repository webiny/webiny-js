import { PageAfterTrashEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { getPageWatchIds } from "~/api/domain/getPageWatchIds.js";

class OnPageTrashedHandlerClass implements PageAfterTrashEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterTrashEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(getPageWatchIds(event.payload.page));
    }
}

export const OnPageTrashedHandler = PageAfterTrashEventHandler.createImplementation({
    implementation: OnPageTrashedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
