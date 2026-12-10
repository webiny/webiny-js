import { createFeature } from "@webiny/feature/admin";
import { DevicePresenter as Abstraction } from "./abstractions.js";
import { DevicePresenter } from "./DevicePresenter.js";

// Needs `DeviceAuthorizationsFeature`.
export const DevicePresenterFeature = createFeature({
    name: "OAuth/DevicePresenter",
    register(container) {
        // Singleton so the state survives re-renders of the page that reads it.
        container.register(DevicePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
