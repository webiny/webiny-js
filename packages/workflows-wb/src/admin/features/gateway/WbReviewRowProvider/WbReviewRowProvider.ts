import { AppReviewRowProvider } from "@webiny/workflows/admin/review/mounting/AppReviewRowProvider.js";
import { WbReviewContentAdapter } from "../WbReviewContentAdapter/abstractions.js";
import { WbReviewRowProvider as Abstraction } from "./abstractions.js";

class WbReviewRowProviderImpl extends AppReviewRowProvider implements Abstraction.Interface {}

export const WbReviewRowProvider = Abstraction.createImplementation({
    implementation: WbReviewRowProviderImpl,
    dependencies: [WbReviewContentAdapter]
});
