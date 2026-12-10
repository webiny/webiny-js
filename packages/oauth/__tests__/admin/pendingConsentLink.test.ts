import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RouterGateway } from "@webiny/app/features/router/abstractions.js";
import type { BrowserLocationDto } from "~/admin/domain/types.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { PendingConsentLinkGateway } from "~/admin/features/pendingConsentLink/abstractions.js";
import { PendingConsentLinkFeature } from "~/admin/features/pendingConsentLink/feature.js";
import { SignInLinkPathsFeature } from "~/admin/features/signInLinks/feature.js";

const AUTHORIZE_LINK = "/oauth/authorize?request=req-1";

/*
 * The browser across one tab's life: the address bar, the tab's session storage and the router.
 * Only the gateways are fakes; the feature is registered as Admin registers it.
 */
const setup = () => {
    const browser = {
        location: { pathname: "/", search: "" } as BrowserLocationDto,
        storage: null as string | null,
        storageBlocked: false,
        replacedWith: [] as string[]
    };

    const open = (url: string) => {
        const [pathname, query] = url.split("?");
        browser.location = { pathname, search: query ? `?${query}` : "" };
    };

    const container = new Container();
    PendingConsentLinkFeature.register(container);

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
            if (browser.storageBlocked) {
                throw new GatewayError({ message: "The operation is insecure." });
            }
            browser.storage = value;
        },
        remove: () => {
            browser.storage = null;
        }
    });
    container.registerInstance(RouterGateway, {
        replaceState: (url: string) => {
            browser.replacedWith.push(url);
            open(url);
        }
    } as unknown as RouterGateway.Interface);

    const { keep, restore } = PendingConsentLinkFeature.resolve(container);
    // What `<SignInLinkPath />` adds for a page of another package.
    const addPage = (path: string) => {
        const { registry } = SignInLinkPathsFeature.resolve(container);
        registry.add({ path, notice: { title: "A page", description: "Sign in." } });
    };
    return { browser, open, keep, restore, addPage };
};

describe("Pending consent link", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-07T10:00:00Z"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("brings a signed-out user back to the consent link after an IdP redirect lands on the home page", async () => {
        const { browser, open, keep, restore } = setup();

        // Admin opens on the consent link; the IdP's login screen redirects away.
        open(AUTHORIZE_LINK);
        expect((await keep.execute()).isOk()).toBe(true);

        // The IdP sends the browser back to Admin's origin, which loads again.
        open("/?code=idp-code&state=idp-state");
        await keep.execute();

        // Signed in: Admin reopens the consent link, replacing the landing page.
        const restored = await restore.execute();

        expect(restored.isOk()).toBe(true);
        expect(browser.replacedWith).toEqual([AUTHORIZE_LINK]);
        expect(browser.storage).toBeNull();
    });

    it("keeps the Device page link with its code", async () => {
        const { browser, open, keep, restore } = setup();

        open("/device?user_code=BDFG-HJKL");
        await keep.execute();
        open("/");
        await restore.execute();

        expect(browser.replacedWith).toEqual(["/device?user_code=BDFG-HJKL"]);
    });

    it("doesn't navigate when Admin is already on the kept link, and forgets it", async () => {
        const { browser, open, keep, restore } = setup();

        open(AUTHORIZE_LINK);
        await keep.execute();
        await restore.execute();

        expect(browser.replacedWith).toEqual([]);
        expect(browser.storage).toBeNull();
    });

    it("leaves a plain sign-in alone", async () => {
        const { browser, open, keep, restore } = setup();

        open("/cms/content-entries");
        await keep.execute();
        await restore.execute();

        expect(browser.storage).toBeNull();
        expect(browser.replacedWith).toEqual([]);
    });

    it("reopens the link only once, so a later sign-in in the same tab lands normally", async () => {
        const { browser, open, keep, restore } = setup();

        open(AUTHORIZE_LINK);
        await keep.execute();
        open("/");
        await restore.execute();

        open("/");
        await restore.execute();

        expect(browser.replacedWith).toEqual([AUTHORIZE_LINK]);
    });

    it("drops a link older than a sign-in request lives", async () => {
        const { browser, open, keep, restore } = setup();

        open(AUTHORIZE_LINK);
        await keep.execute();
        open("/");
        vi.advanceTimersByTime(11 * 60 * 1000);
        await restore.execute();

        expect(browser.replacedWith).toEqual([]);
        expect(browser.storage).toBeNull();
    });

    it("ignores a stored value that isn't a consent link", async () => {
        const { browser, restore } = setup();

        browser.storage = JSON.stringify({ url: "https://evil.example/", savedAt: Date.now() });
        await restore.execute();
        browser.storage = "{not json";
        await restore.execute();

        expect(browser.replacedWith).toEqual([]);
    });

    it("fails without throwing when the browser blocks session storage", async () => {
        const { browser, open, keep } = setup();

        browser.storageBlocked = true;
        open(AUTHORIZE_LINK);
        const kept = await keep.execute();

        if (!kept.isFail()) {
            throw new Error("Expected keeping the link to fail.");
        }
        expect(kept.error.message).toBe("The operation is insecure.");
    });

    it("keeps a page another package added, even when it was added after the keeper was built", async () => {
        const { browser, open, keep, restore, addPage } = setup();
        addPage("/mcp/upload/");

        open("/mcp/upload/abc123");
        await keep.execute();
        open("/");
        await restore.execute();

        expect(browser.replacedWith).toEqual(["/mcp/upload/abc123"]);
    });

    it("keeps only the paths under an added prefix, not the prefix itself", async () => {
        const { browser, open, keep, restore, addPage } = setup();
        addPage("/mcp/upload/");

        open("/mcp/upload");
        await keep.execute();
        open("/mcp/uploads/abc");
        await keep.execute();
        await restore.execute();

        expect(browser.storage).toBeNull();
        expect(browser.replacedWith).toEqual([]);
    });
});
