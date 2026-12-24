import { makeAutoObservable } from "mobx";
import { WcpService } from "~/features/wcp/abstractions.js";
import { WcpEnvironmentNoticePresenter as Abstraction } from "./abstractions.js";

const LABEL = "Non-production";
const LEARN_MORE_URL = "https://webiny.link/non-production-environment";

class WcpEnvironmentNoticePresenterImpl implements Abstraction.Interface {
    constructor(private wcpService: WcpService.Interface) {
        makeAutoObservable(this);
    }

    get vm(): Abstraction.ViewModel {
        return { notice: this.notice };
    }

    private get notice(): Abstraction.Notice | null {
        // Local work always runs with a personal environment, so only a deployed admin shows the notice.
        if (process.env.NODE_ENV === "development") {
            return null;
        }

        const environment = this.wcpService.getEnvironment();
        if (!environment || environment.isProduction()) {
            return null;
        }

        return {
            label: LABEL,
            description: `This project uses the API key of the "${environment.slug}" WCP environment. Use the production environment's API key for a live project.`,
            learnMoreUrl: LEARN_MORE_URL
        };
    }
}

export const WcpEnvironmentNoticePresenter = Abstraction.createImplementation({
    implementation: WcpEnvironmentNoticePresenterImpl,
    dependencies: [WcpService]
});
