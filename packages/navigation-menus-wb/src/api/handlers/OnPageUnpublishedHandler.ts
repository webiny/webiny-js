import { PageAfterUnpublishEventHandler } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { getPageWatchIds } from "~/api/domain/getPageWatchIds.js";

class OnPageUnpublishedHandlerClass implements PageAfterUnpublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: PageAfterUnpublishEventHandler.Event): Promise<void> {
        await this.watchTrigger.execute(getPageWatchIds(event.payload.page));
    }
}

export const OnPageUnpublishedHandler = PageAfterUnpublishEventHandler.createImplementation({
    implementation: OnPageUnpublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
