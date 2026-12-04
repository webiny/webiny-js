import { PageRevisionAfterDeleteEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { getPageWatchIds } from "~/api/domain/getPageWatchIds.js";

/**
 * Only deleting the published revision changes what menus see.
 */
class OnPageRevisionDeletedHandlerClass implements PageRevisionAfterDeleteEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageRevisionAfterDeleteEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        if (page.status !== "published") {
            return;
        }
        await this.watchTrigger.execute(getPageWatchIds(page));
    }
}

export const OnPageRevisionDeletedHandler =
    PageRevisionAfterDeleteEventHandler.createImplementation({
        implementation: OnPageRevisionDeletedHandlerClass,
        dependencies: [NavigationMenuWatchTrigger]
    });
