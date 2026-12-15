import { PageAfterMoveEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

class OnPageMovedHandlerClass implements PageAfterMoveEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterMoveEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(WbPageWatchIds.event(event.payload.page));
    }
}

export const OnPageMovedHandler = PageAfterMoveEventHandler.createImplementation({
    implementation: OnPageMovedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
