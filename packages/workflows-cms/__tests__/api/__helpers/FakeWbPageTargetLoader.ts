import { ReviewTargetLoader } from "@webiny/workflows/api/features/review/ReviewTargetLoader/index.js";
import { ADMIN } from "./identities.js";

class FakeWbPageTargetLoaderImpl implements ReviewTargetLoader.Interface {
    public canLoad(model: string): boolean {
        return model === "wb.page";
    }

    public async load(): Promise<ReviewTargetLoader.Target | null> {
        return {
            title: "Page 1",
            context: {
                folder: null,
                modelId: "wbyWbPage",
                title: "Page 1",
                contentTypeName: "Page",
                author: { id: ADMIN.id, displayName: ADMIN.displayName }
            }
        };
    }
}

export const FakeWbPageTargetLoader = ReviewTargetLoader.createImplementation({
    implementation: FakeWbPageTargetLoaderImpl,
    dependencies: []
});
