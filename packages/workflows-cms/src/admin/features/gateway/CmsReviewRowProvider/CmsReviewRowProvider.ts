import { AppReviewRowProvider } from "@webiny/workflows/admin/review/mounting/AppReviewRowProvider.js";
import { CmsReviewContentAdapter } from "../CmsReviewContentAdapter/abstractions.js";
import { CmsReviewRowProvider as Abstraction } from "./abstractions.js";

class CmsReviewRowProviderImpl extends AppReviewRowProvider implements Abstraction.Interface {}

export const CmsReviewRowProvider = Abstraction.createImplementation({
    implementation: CmsReviewRowProviderImpl,
    dependencies: [CmsReviewContentAdapter]
});
