import { makeAutoObservable } from "mobx";
import { WcpService } from "~/features/wcp/abstractions.js";
import { WcpEnvironmentNoticePresenter as Abstraction } from "./abstractions.js";

const LABEL = "Non-production environment";

/*
 * A project that runs with the API key of a dev or personal WCP environment works, but WCP doesn't
 * treat it as the live project. The notice tells the team to switch to the production key.
 */
class WcpEnvironmentNoticePresenterImpl implements Abstraction.Interface {
    constructor(private wcpService: WcpService.Interface) {
        makeAutoObservable(this);
    }

    get vm(): Abstraction.ViewModel {
        return { notice: this.notice };
    }

    private get notice(): Abstraction.Notice | null {
        const environment = this.wcpService.getEnvironment();
        if (!environment || environment.isProduction()) {
            return null;
        }

        return {
            label: LABEL,
            description: `This project uses the API key of the "${environment.slug}" WCP environment. Use the production environment's API key for a live project.`
        };
    }
}

export const WcpEnvironmentNoticePresenter = Abstraction.createImplementation({
    implementation: WcpEnvironmentNoticePresenterImpl,
    dependencies: [WcpService]
});
