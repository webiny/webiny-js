import { WB_PAGE_NAMESPACE } from "./WB_PAGE_NAMESPACE.js";

export class WbPageNamespace {
    public static assert(namespace: string): void {
        if (namespace !== WB_PAGE_NAMESPACE) {
            throw new Error(`Invalid app name: "${namespace}".`);
        }
    }
}
