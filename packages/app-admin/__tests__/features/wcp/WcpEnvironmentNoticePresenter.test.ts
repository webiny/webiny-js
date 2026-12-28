import { afterEach } from "vitest";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { NullLicense } from "@webiny/wcp";
import { WcpEnvironment } from "@webiny/wcp";
import type { ILicense } from "@webiny/wcp/types.js";
import { WcpService } from "~/features/wcp/abstractions.js";
import { WcpEnvironmentNoticePresenterFeature } from "~/presentation/wcpEnvironment/feature.js";

class StaticWcpService implements WcpService.Interface {
    constructor(private environment: WcpEnvironment | null) {}

    getProject(): ILicense {
        return new NullLicense();
    }

    getEnvironment(): WcpEnvironment | null {
        return this.environment;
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

const setup = (environmentId: string | null) => {
    const container = new Container();
    const environment = WcpEnvironment.fromId(environmentId);
    const wcpService = new StaticWcpService(environment);
    container.registerInstance(WcpService, wcpService);
    WcpEnvironmentNoticePresenterFeature.register(container);
    return WcpEnvironmentNoticePresenterFeature.resolve(container).presenter;
};

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("WcpEnvironmentNoticePresenter", () => {
    it("shows nothing when the environment isn't known", () => {
        expect(setup(null).vm).toEqual({ notice: null });
    });

    it("shows nothing on the production environment", () => {
        expect(setup("production#6xkarwgfha").vm).toEqual({ notice: null });
    });

    it("names the environment on a non-production one", () => {
        expect(setup("dev#atfnvduid5").vm).toEqual({
            notice: {
                label: "Non-production",
                title: "Non-production environment",
                description:
                    'This project uses the API key of your "dev" environment. Switch to your production environment\'s key before you go live.',
                learnMoreUrl: "https://webiny.link/non-production-environment"
            }
        });
    });

    it("shows nothing in a development build", () => {
        vi.stubEnv("NODE_ENV", "development");

        expect(setup("dev#atfnvduid5").vm).toEqual({ notice: null });
    });
});
