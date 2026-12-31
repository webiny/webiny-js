import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { getWcpProjectLicense } from "@webiny/wcp";
import { NullLicense } from "@webiny/wcp";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import type { KernelInstance } from "@webiny/api-kernel-core";
import { WcpLicenseLoader } from "~/features/wcp/WcpLicenseLoader.js";

vi.mock("@webiny/wcp", async importOriginal => {
    const original = await importOriginal<typeof import("@webiny/wcp")>();
    return { ...original, getWcpProjectLicense: vi.fn() };
});

vi.mock("~/features/wcp/resolveWcpProjectEnvironment.js", () => {
    return {
        resolveWcpProjectEnvironment: () => {
            return { id: "", apiKey: "api-key", org: { id: "acme" }, project: { id: "web" } };
        }
    };
});

const fetchMock = vi.mocked(getWcpProjectLicense);

const createKernel = (): KernelInstance.Interface => {
    return { id: Symbol("Kernel") };
};

const BLOCK_MS = 5 * 60 * 1000;
let now = new Date(2026, 0, 1, 8, 1).getTime();

describe("WcpLicenseLoader", () => {
    beforeEach(() => {
        // Moves to the next 5-minute block, so every test fetches.
        now += BLOCK_MS;
        vi.useFakeTimers({ toFake: ["Date"], now });
        fetchMock.mockResolvedValue(null);
    });

    afterEach(() => {
        vi.useRealTimers();
        fetchMock.mockReset();
    });

    it("fetches one license for the requests of a server that arrive together", async () => {
        const kernel = createKernel();

        const licenses = await Promise.all([
            WcpLicenseLoader.load(undefined, kernel),
            WcpLicenseLoader.load(undefined, kernel),
            WcpLicenseLoader.load(undefined, kernel)
        ]);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(new Set(licenses).size).toBe(1);
        expect(WcpLicenseLoader.getCached()).toBe(licenses[0]);
    });

    it("reuses the license in every kernel until its 5-minute block is over", async () => {
        await WcpLicenseLoader.load(undefined, createKernel());
        await WcpLicenseLoader.load(undefined, createKernel());
        expect(fetchMock).toHaveBeenCalledTimes(1);

        vi.setSystemTime(now + BLOCK_MS);
        now += BLOCK_MS;
        await WcpLicenseLoader.load(undefined, createKernel());
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("doesn't wait on a fetch that another kernel abandoned", async () => {
        fetchMock.mockReturnValueOnce(new Promise(() => {}));
        void WcpLicenseLoader.load(undefined, createKernel());

        await WcpLicenseLoader.load(undefined, createKernel());
        await WcpLicenseLoader.load(undefined, createKernel());

        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("keeps the license when a fetch that started earlier fails after it", async () => {
        let failEarlier: (license: null) => void = () => undefined;
        fetchMock.mockReturnValueOnce(
            new Promise(resolve => {
                failEarlier = resolve;
            })
        );
        const earlier = WcpLicenseLoader.load(undefined, createKernel());

        // The earlier fetch is still running when the next block starts.
        now += BLOCK_MS;
        vi.setSystemTime(now);
        fetchMock.mockResolvedValueOnce(createTestWcpLicense());
        const license = await WcpLicenseLoader.load(undefined, createKernel());
        expect(license).not.toBeInstanceOf(NullLicense);

        failEarlier(null);
        expect(await earlier).toBe(license);
        expect(WcpLicenseLoader.getCached()).toBe(license);
        expect(await WcpLicenseLoader.load(undefined, createKernel())).toBe(license);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("tries again after a fetch that threw, and keeps the last license meanwhile", async () => {
        const last = WcpLicenseLoader.getCached();
        fetchMock.mockRejectedValueOnce(new Error("WCP is down."));

        await expect(WcpLicenseLoader.load()).rejects.toThrow("WCP is down.");
        expect(WcpLicenseLoader.getCached()).toBe(last);

        await WcpLicenseLoader.load();
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("serves a seeded license without fetching", async () => {
        const seeded = new NullLicense();
        WcpLicenseLoader.seed(seeded);

        expect(await WcpLicenseLoader.load(undefined, createKernel())).toBe(seeded);
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
