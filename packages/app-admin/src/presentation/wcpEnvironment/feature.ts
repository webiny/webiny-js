import { createFeature } from "@webiny/feature/admin";
import { WcpEnvironmentNoticePresenter as Abstraction } from "./abstractions.js";
import { WcpEnvironmentNoticePresenter } from "./WcpEnvironmentNoticePresenter.js";

export const WcpEnvironmentNoticePresenterFeature = createFeature({
    name: "Wcp/WcpEnvironmentNoticePresenter",
    register(container) {
        container.register(WcpEnvironmentNoticePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
