import { PageRevisionAfterDeleteEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";

/**
 * Only deleting the published revision changes what menus see.
 */
class OnPageRevisionDeletedHandlerImpl implements PageRevisionAfterDeleteEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageRevisionAfterDeleteEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        if (page.status !== "published") {
            return;
        }
        const watchIds = WbPageWatchIds.event(page);
        await this.watchTrigger.execute(watchIds);
    }
}

export const OnPageRevisionDeletedHandler =
    PageRevisionAfterDeleteEventHandler.createImplementation({
        implementation: OnPageRevisionDeletedHandlerImpl,
        dependencies: [NavigationMenuWatchTrigger]
    });
