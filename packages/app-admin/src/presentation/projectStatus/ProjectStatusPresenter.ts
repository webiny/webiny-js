import { makeAutoObservable } from "mobx";
import { ProjectStatus } from "@webiny/wcp";
import type { ProjectStatusMessageType } from "@webiny/wcp/types.js";
import { WcpService } from "~/features/wcp/abstractions.js";
import { ProjectStatusRepository } from "~/features/wcp/projectStatus/abstractions.js";
import { ProjectStatusPresenter as Abstraction } from "./abstractions.js";

const BANNER_VARIANTS: Record<ProjectStatusMessageType, Abstraction.Banner["variant"]> = {
    red: "error",
    yellow: "warning",
    green: "info"
};

const SHUT_DOWN_TITLE = "This project has been shut down";
const SHUT_DOWN_MESSAGE =
    "This project is not available. Contact the project owner for more information.";

const LOGIN_BLOCKED_TITLE = "Logging in is blocked";
const LOGIN_BLOCKED_MESSAGE =
    "You can't log in to this project right now. Contact the project owner for more information.";

class ProjectStatusPresenterImpl implements Abstraction.Interface {
    constructor(
        private repository: ProjectStatusRepository.Interface,
        private wcpService: WcpService.Interface
    ) {
        makeAutoObservable(this);
    }

    get vm(): Abstraction.ViewModel {
        return {
            screen: this.screen,
            banner: this.banner
        };
    }

    private get screen(): Abstraction.Screen | null {
        const refusal = this.repository.getRefusal();
        if (!refusal) {
            return null;
        }

        if (refusal.isShutDown()) {
            return {
                state: "shutDown",
                title: SHUT_DOWN_TITLE,
                message: refusal.message?.text ?? SHUT_DOWN_MESSAGE
            };
        }

        return {
            state: "loginBlocked",
            title: LOGIN_BLOCKED_TITLE,
            message: refusal.message?.text ?? LOGIN_BLOCKED_MESSAGE
        };
    }

    private get banner(): Abstraction.Banner | null {
        const license = this.wcpService.getProject();
        const { message } = ProjectStatus.fromLicense(license);
        if (!message) {
            return null;
        }

        return { variant: BANNER_VARIANTS[message.type], message: message.text };
    }
}

export const ProjectStatusPresenter = Abstraction.createImplementation({
    implementation: ProjectStatusPresenterImpl,
    dependencies: [ProjectStatusRepository, WcpService]
});
