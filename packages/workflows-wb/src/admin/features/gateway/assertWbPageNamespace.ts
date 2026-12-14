import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

export const assertWbPageNamespace = (namespace: string): void => {
    if (namespace !== WB_PAGE_NAMESPACE) {
        throw new Error(`Invalid app name: "${namespace}".`);
    }
};
