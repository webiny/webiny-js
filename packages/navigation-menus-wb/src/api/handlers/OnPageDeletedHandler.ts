import { PageAfterDeleteEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { getPageWatchIds } from "~/api/domain/getPageWatchIds.js";

class OnPageDeletedHandlerClass implements PageAfterDeleteEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterDeleteEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(getPageWatchIds(event.payload.page));
    }
}

export const OnPageDeletedHandler = PageAfterDeleteEventHandler.createImplementation({
    implementation: OnPageDeletedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
