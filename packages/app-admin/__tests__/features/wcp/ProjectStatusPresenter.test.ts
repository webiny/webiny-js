import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { License } from "@webiny/wcp";
import { NullLicense } from "@webiny/wcp";
import { ProjectStatus } from "@webiny/wcp";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import type { ILicense } from "@webiny/wcp/types.js";
import { WcpService } from "~/features/wcp/abstractions.js";
import { ProjectStatusFeature } from "~/features/wcp/projectStatus/feature.js";
import { ProjectStatusPresenterFeature } from "~/presentation/projectStatus/feature.js";

class StaticWcpService implements WcpService.Interface {
    constructor(private license: ILicense) {}

    getProject(): ILicense {
        return this.license;
    }

    getEnvironment(): null {
        return null;
    }

    isLoaded(): boolean {
        return true;
    }

    canUseFeature(): boolean {
        return false;
    }

    async loadProject(): Promise<void> {
        return;
    }
}

const licenseWithStatus = (status: unknown) => {
    const dto = {
        orgId: "org",
        projectId: "project",
        package: { features: { status } }
    } as unknown as DecryptedWcpProjectLicense;
    return License.fromLicenseDto(dto);
};

const setup = (license: ILicense = new NullLicense()) => {
    const container = new Container();
    const wcpService = new StaticWcpService(license);
    container.registerInstance(WcpService, wcpService);
    ProjectStatusFeature.register(container);
    ProjectStatusPresenterFeature.register(container);

    return {
        repository: ProjectStatusFeature.resolve(container).repository,
        presenter: ProjectStatusPresenterFeature.resolve(container).presenter
    };
};

const refusal = (code: string, data: unknown) => {
    const status = ProjectStatus.fromError({ code, data });
    if (!status) {
        throw new Error("Not a refusal.");
    }
    return status;
};

describe("ProjectStatusPresenter", () => {
    it("shows the app and no banner for an active project", () => {
        const { presenter } = setup();

        expect(presenter.vm).toEqual({ screen: null, banner: null });
    });

    it("shows the shut down screen with the WCP message", () => {
        const { repository, presenter } = setup();

        const status = refusal(ProjectStatus.SHUT_DOWN_CODE, {
            state: "shutDown",
            message: { type: "red", text: "Your plan has ended." }
        });
        repository.saveRefusal(status);

        expect(presenter.vm.screen).toEqual({
            state: "shutDown",
            title: "This project has been shut down",
            message: "Your plan has ended."
        });
    });

    it("shows the shut down screen with the default text when WCP sent no message", () => {
        const { repository, presenter } = setup();

        const status = refusal(ProjectStatus.SHUT_DOWN_CODE, undefined);
        repository.saveRefusal(status);

        expect(presenter.vm.screen?.message).toBe(
            "This project is not available. Contact the project owner for more information."
        );
    });

    it("shows the login blocked screen", () => {
        const { repository, presenter } = setup();

        const status = refusal(ProjectStatus.LOGIN_BLOCKED_CODE, {
            state: "loginBlocked",
            message: null
        });
        repository.saveRefusal(status);

        expect(presenter.vm.screen).toEqual({
            state: "loginBlocked",
            title: "Logging in is blocked",
            message:
                "You can't log in to this project right now. Contact the project owner for more information."
        });
    });

    it.each([
        ["red", "error"],
        ["yellow", "warning"],
        ["green", "success"]
    ])("shows a %s license message as a %s banner", (type, variant) => {
        const license = licenseWithStatus({
            enabled: true,
            options: { message: { type, text: "Maintenance on Friday." } }
        });

        const { presenter } = setup(license);

        expect(presenter.vm.banner).toEqual({ variant, message: "Maintenance on Friday." });
    });
});
