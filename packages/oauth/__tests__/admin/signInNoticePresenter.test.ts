import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RouterGateway } from "@webiny/app/features/router/abstractions.js";
import type { BrowserLocationDto, ConsentClientDto } from "~/admin/domain/types.js";
import { AuthorizationRequestGateway } from "~/admin/features/authorizationRequests/abstractions.js";
import { AuthorizationRequestsFeature } from "~/admin/features/authorizationRequests/feature.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { PendingConsentLinkGateway } from "~/admin/features/pendingConsentLink/abstractions.js";
import { PendingConsentLinkFeature } from "~/admin/features/pendingConsentLink/feature.js";
import { SignInNoticePresenterFeature } from "~/admin/presentation/signInNotice/feature.js";
import { SignInLinkPathsFeature } from "~/admin/features/signInLinks/feature.js";

const DESCRIPTION =
    "Sign in to review the request. You'll choose whether to allow or deny access next.";

const NOTICE = {
    title: "An app wants access to your Webiny account",
    description: DESCRIPTION,
    note: null
};

const CLAUDE: ConsentClientDto = {
    clientId: "https://claude.ai/oauth/mcp-oauth-client-metadata",
    clientName: "Claude",
    clientRegistration: "metadataDocument",
    clientLogoUri: null,
    clientUri: "https://claude.ai"
};

const SELF_REGISTERED: ConsentClientDto = {
    clientId: "c-123",
    clientName: "Webiny Admin",
    clientRegistration: "dynamic",
    clientLogoUri: null,
    clientUri: null
};

/*
 * The sign-in screen's notice, with the browser faked (the address bar, and the tab's session
 * storage, where the link waits through an IdP's redirect) and the API's answer to "who is behind
 * this request" faked per request id.
 */
const setup = () => {
    const browser = {
        location: { pathname: "/", search: "" } as BrowserLocationDto,
        storage: null as string | null,
        storageBlocked: false
    };
    const api = {
        clients: {} as Record<string, ConsentClientDto | GatewayError>,
        asked: [] as string[],
        // While set, the API hasn't answered yet.
        hold: null as Promise<void> | null
    };

    const open = (url: string) => {
        const [pathname, query] = url.split("?");
        browser.location = { pathname, search: query ? `?${query}` : "" };
    };

    const container = new Container();
    PendingConsentLinkFeature.register(container);
    AuthorizationRequestsFeature.register(container);
    SignInNoticePresenterFeature.register(container);

    container.registerInstance(AuthorizationRequestGateway, {
        get: async () => {
            throw new Error("Signed out: only the client may be asked for.");
        },
        getClient: async id => {
            api.asked.push(id);
            if (api.hold) {
                await api.hold;
            }
            const client = api.clients[id];
            if (client instanceof GatewayError) {
                throw client;
            }
            return client ?? null;
        },
        approve: async () => {
            throw new Error("Signed out: nothing may be decided.");
        },
        deny: async () => {
            throw new Error("Signed out: nothing may be decided.");
        }
    });

    container.registerInstance(BrowserLocationGateway, {
        current: () => browser.location,
        leaveTo: () => {
            throw new Error("Not expected to leave Admin.");
        }
    });
    container.registerInstance(PendingConsentLinkGateway, {
        read: () => {
            if (browser.storageBlocked) {
                throw new GatewayError({ message: "The operation is insecure." });
            }
            return browser.storage;
        },
        write: value => {
            browser.storage = value;
        },
        remove: () => {
            browser.storage = null;
        }
    });
    // The feature also restores the link after the sign-in; the notice never navigates.
    container.registerInstance(RouterGateway, {
        replaceState: () => {
            throw new Error("The notice must not navigate.");
        }
    } as unknown as RouterGateway.Interface);

    const { keep } = PendingConsentLinkFeature.resolve(container);
    const { presenter } = SignInNoticePresenterFeature.resolve(container);
    const { registry } = SignInLinkPathsFeature.resolve(container);
    return { browser, api, open, keep, presenter, registry };
};

describe("Sign-in notice", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-08T10:00:00Z"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("names the app when Admin is opened on its authorize link", async () => {
        const { api, open, presenter } = setup();
        api.clients["req-1"] = CLAUDE;

        open("/oauth/authorize?request=req-1");
        await presenter.init();

        expect(presenter.vm.notice).toEqual({
            title: "Claude wants access to your Webiny account",
            description: DESCRIPTION,
            note: null
        });
    });

    it("says a self-registered app's name isn't verified", async () => {
        const { api, open, presenter } = setup();
        api.clients["req-1"] = SELF_REGISTERED;

        open("/oauth/authorize?request=req-1");
        await presenter.init();

        expect(presenter.vm.notice).toEqual({
            title: "Webiny Admin wants access to your Webiny account",
            description: DESCRIPTION,
            note: "Webiny Admin registered itself with Webiny, so its name isn't verified."
        });
    });

    it("shows the notice before the API answers, then names the app", async () => {
        const { api, open, presenter } = setup();
        api.clients["req-1"] = CLAUDE;

        let answer = () => {};
        api.hold = new Promise(resolve => {
            answer = resolve;
        });

        open("/oauth/authorize?request=req-1");
        const init = presenter.init();
        await vi.waitFor(() => expect(api.asked).toEqual(["req-1"]));
        expect(presenter.vm.notice).toEqual(NOTICE);

        answer();
        await init;
        expect(presenter.vm.notice?.title).toBe("Claude wants access to your Webiny account");
    });

    it("stays generic when the request has expired or was already used", async () => {
        const { open, presenter } = setup();

        open("/oauth/authorize?request=req-gone");
        await presenter.init();

        expect(presenter.vm.notice).toEqual(NOTICE);
    });

    it("stays generic when the API can't be reached", async () => {
        const { api, open, presenter } = setup();
        api.clients["req-1"] = new GatewayError({ message: "Failed to fetch" });

        open("/oauth/authorize?request=req-1");
        await presenter.init();

        expect(presenter.vm.notice).toEqual(NOTICE);
    });

    it("stays generic for a device login, without asking the API", async () => {
        const { api, open, presenter } = setup();

        open("/device?user_code=BDFG-HJKL");
        await presenter.init();

        expect(presenter.vm.notice).toEqual(NOTICE);
        expect(api.asked).toEqual([]);
    });

    it("still names the app after an IdP's redirect lands back on the home page", async () => {
        const { api, open, keep, presenter } = setup();
        api.clients["req-1"] = CLAUDE;

        open("/oauth/authorize?request=req-1");
        await keep.execute();
        open("/");
        await presenter.init();

        expect(presenter.vm.notice?.title).toBe("Claude wants access to your Webiny account");
    });

    it("shows nothing on a plain sign-in", async () => {
        const { open, presenter } = setup();

        open("/cms/content-entries");
        await presenter.init();

        expect(presenter.vm.notice).toBeNull();
    });

    it("shows nothing once the kept link is older than a sign-in request lives", async () => {
        const { open, keep, presenter } = setup();

        open("/oauth/authorize?request=req-1");
        await keep.execute();
        open("/");
        vi.advanceTimersByTime(11 * 60 * 1000);
        await presenter.init();

        expect(presenter.vm.notice).toBeNull();
    });

    it("shows nothing when the browser blocks session storage", async () => {
        const { browser, presenter } = setup();

        browser.storageBlocked = true;
        await presenter.init();

        expect(presenter.vm.notice).toBeNull();
    });

    it("clears the notice on a later plain sign-in in the same tab", async () => {
        const { browser, open, presenter } = setup();

        open("/oauth/authorize?request=req-1");
        await presenter.init();
        open("/");
        browser.storage = null;
        await presenter.init();

        expect(presenter.vm.notice).toBeNull();
    });

    it("shows the notice of a page another package keeps, and asks the API nothing", async () => {
        const { api, open, keep, presenter, registry } = setup();
        registry.add({
            path: "/mcp/upload/",
            notice: {
                title: "An app is waiting for a file from you",
                description: "Sign in to upload it."
            }
        });

        open("/mcp/upload/abc123");
        await keep.execute();
        open("/");
        await presenter.init();

        expect(presenter.vm.notice).toEqual({
            title: "An app is waiting for a file from you",
            description: "Sign in to upload it.",
            note: null
        });
        expect(api.asked).toEqual([]);
    });
});
