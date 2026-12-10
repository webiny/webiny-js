import { createFeature } from "@webiny/feature/admin";
import { SampleFrontendPresenter as PresenterAbstraction } from "./abstractions.js";
import { SampleFrontendPresenterRegistration } from "./SampleFrontendPresenter.js";

export const SampleFrontendFeature = createFeature({
    name: "WebsiteBuilder/Editor/SampleFrontend",
    register(container) {
        // Holds no state of its own: it reads the preview domain, so a singleton serves every editor.
        container.register(SampleFrontendPresenterRegistration).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(PresenterAbstraction)
        };
    }
});
