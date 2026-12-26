import "~/admin/types.js";
import type { ListPublishRow } from "@webiny/workflows/admin/review/presentation/listActions/ListPublishRow.js";
import type { WbPageSystem } from "@webiny/app-website-builder/types.js";
import { WbPageStatus } from "@webiny/app-website-builder/constants.js";

export interface PublishRowPage {
    status: string;
    system: WbPageSystem | null;
}

export class WbListPublishRow {
    static fromPage(page: PublishRowPage): ListPublishRow {
        return {
            reviewState: page.system?.workflow?.reviewState ?? null,
            isPublished: page.status === WbPageStatus.Published,
            isUnpublished: page.status === WbPageStatus.Unpublished
        };
    }
}
