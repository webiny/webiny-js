import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsEntryReviewNamespace } from "@webiny/workflows/api/features/review/CmsEntryReviewNamespace/index.js";

// Public CMS models review under `cms.<modelId>`; private models are left to their app (R51).
class CmsModelReviewNamespaceImpl implements CmsEntryReviewNamespace.Interface {
    public resolve(model: CmsModel): string | null {
        return CmsNamespace.forModel(model)?.toString() ?? null;
    }
}

export const CmsModelReviewNamespace = CmsEntryReviewNamespace.createImplementation({
    implementation: CmsModelReviewNamespaceImpl,
    dependencies: []
});
