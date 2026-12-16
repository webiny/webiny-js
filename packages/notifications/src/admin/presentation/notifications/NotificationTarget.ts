import { Route } from "@webiny/app-admin";
import type { useRouter } from "@webiny/app-admin";
import type { NotificationLink } from "~/admin/types.js";

// Deep-link query params consumed by @webiny/app-collaboration; duplicated so notifications has no dependency on it.
const COLLAB_THREAD_PARAM = "commentThread";
const COLLAB_FIELD_PARAM = "commentField";

// Routes mirror the Headless CMS and Website Builder ones so we can navigate without depending on those packages.
const CMS_ENTRIES_ROUTE = new Route({
    name: "Cms/ContentEntries/List",
    path: "/cms/content-entries/:modelId",
    params: zod => ({
        modelId: zod.string(),
        id: zod.string().optional(),
        [COLLAB_THREAD_PARAM]: zod.string().optional(),
        [COLLAB_FIELD_PARAM]: zod.string().optional()
    })
});

const WB_PAGE_EDITOR_ROUTE = new Route({
    name: "WebsiteBuilder/Pages/Editor",
    path: "/website-builder/pages/editor/:id",
    params: zod => ({
        id: zod.string()
    })
});

interface CmsParams {
    modelId: string;
    id: string;
    commentThread?: string;
    commentField?: string;
}

type Router = ReturnType<typeof useRouter>;

export class NotificationTarget {
    private constructor(
        readonly routeName: string,
        readonly params: object,
        private readonly navigate: (router: Router) => void
    ) {}

    open(router: Router): void {
        this.navigate(router);
    }

    static fromLink(link?: NotificationLink | null): NotificationTarget | null {
        if (!link || !link.contentId) {
            return null;
        }
        if (link.app === "cms") {
            return NotificationTarget.fromCms(link, link.contentId);
        }
        if (link.app === "wb") {
            return NotificationTarget.fromWb(link.contentId);
        }
        return null;
    }

    private static fromCms(link: NotificationLink, contentId: string): NotificationTarget | null {
        const [modelId, entryId] = contentId.split(":");
        if (!modelId || !entryId) {
            return null;
        }
        const params: CmsParams = { modelId, id: entryId };
        if (link.threadId) {
            params.commentThread = link.threadId;
            if (link.locator) {
                params.commentField = link.locator;
            }
        }
        return new NotificationTarget(CMS_ENTRIES_ROUTE.name, params, router => {
            router.goToRoute(CMS_ENTRIES_ROUTE, params);
        });
    }

    private static fromWb(contentId: string): NotificationTarget | null {
        if (!contentId.includes("#")) {
            return null;
        }
        const params = { id: contentId };
        return new NotificationTarget(WB_PAGE_EDITOR_ROUTE.name, params, router => {
            router.goToRoute(WB_PAGE_EDITOR_ROUTE, params);
        });
    }
}
