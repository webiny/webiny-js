import { PageAfterMoveEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { getPageWatchIds } from "~/api/domain/getPageWatchIds.js";

class OnPageMovedHandlerClass implements PageAfterMoveEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterMoveEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(getPageWatchIds(event.payload.page));
    }
}

export const OnPageMovedHandler = PageAfterMoveEventHandler.createImplementation({
    implementation: OnPageMovedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
