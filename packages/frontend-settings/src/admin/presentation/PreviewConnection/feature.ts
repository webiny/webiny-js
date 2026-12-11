import { createFeature } from "@webiny/feature/admin";
import { PreviewConnectionPresenter as PresenterAbstraction } from "./abstractions.js";
import { PreviewConnectionPresenter } from "./PreviewConnectionPresenter.js";
import { FetchOriginProbe } from "./FetchOriginProbe.js";
import { TimeoutScheduler } from "./TimeoutScheduler.js";
import { DocumentPageVisibility } from "./DocumentPageVisibility.js";

/**
 * Whether a preview iframe is talking to a frontend. Not tied to a particular editor: the host
 * tells it what loaded and when the handshake arrived, and it asks the host to reload.
 */
export const PreviewConnectionFeature = createFeature({
    name: "FrontendSettings/PreviewConnection",
    register(container) {
        container.register(FetchOriginProbe).inSingletonScope();
        container.register(TimeoutScheduler).inSingletonScope();
        container.register(DocumentPageVisibility).inSingletonScope();
        // Not a singleton: every preview gets its own, and `useFeature` keeps it for the mount.
        container.register(PreviewConnectionPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(PresenterAbstraction)
        };
    }
});
