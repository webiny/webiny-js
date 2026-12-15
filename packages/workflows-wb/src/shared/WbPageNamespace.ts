import { WB_PAGE_NAMESPACE } from "./WB_PAGE_NAMESPACE.js";

// The review namespace of Website Builder pages, `wb.page`; no other namespace belongs to this app.
export class WbPageNamespace {
    public static assert(namespace: string): void {
        if (namespace !== WB_PAGE_NAMESPACE) {
            throw new Error(`Invalid app name: "${namespace}".`);
        }
    }
}
