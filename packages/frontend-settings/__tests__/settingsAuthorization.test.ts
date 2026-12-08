import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { FrontendGetSettingsUseCase } from "~/api/features/getSettings/abstractions.js";
import { FrontendGetSettingsRepository } from "~/api/features/getSettings/abstractions.js";
import { FrontendGetSettingsUseCase as GetSettingsUseCaseImpl } from "~/api/features/getSettings/FrontendGetSettingsUseCase.js";
import { FrontendUpdateSettingsUseCase } from "~/api/features/updateSettings/abstractions.js";
import { FrontendUpdateSettingsRepository } from "~/api/features/updateSettings/abstractions.js";
import { StarterKitsProvider } from "~/api/features/starterKits/abstractions.js";
import { FrontendPermissionsFeature } from "~/api/features/permissions/feature.js";
import { FrontendUpdateSettingsUseCase as UpdateSettingsUseCaseImpl } from "~/api/features/updateSettings/FrontendUpdateSettingsUseCase.js";

/*
 * Reading the domain only needs a signed-in user, because content editors need it to preview.
 * Starter kits contain the frontend integration API key token, so only callers with
 * `dev-tools.frontend-settings.*` get them, and only they can update. The checks go through
 * `FrontendPermissions`, which reads the identity's permissions asynchronously. Checking a lookup
 * without awaiting it tests a Promise, which is always truthy, so these tests pin the awaited
 * behavior: a denied or failed lookup must never reach the update repository.
 */
type Lookup = "allowed" | "denied" | "rejected";

const PERMISSION_NAME = "dev-tools.frontend-settings.*";

const createIdentityContext = (params: { anonymous?: boolean; lookup: Lookup }) => {
    const lookup = async () => {
        if (params.lookup === "rejected") {
            throw new Error("Permission lookup failed.");
        }
    };

    const getPermission = vi.fn(async (name: string) => {
        await lookup();
        return params.lookup === "allowed" && name === PERMISSION_NAME ? { name } : null;
    });

    const getPermissions = vi.fn(async (name: string) => {
        await lookup();
        return params.lookup === "allowed" && name === PERMISSION_NAME ? [{ name }] : [];
    });

    const hasFullAccess = vi.fn(async () => {
        await lookup();
        return false;
    });

    return {
        getIdentity: () => ({ isAnonymous: () => params.anonymous === true }),
        getPermission,
        getPermissions,
        hasFullAccess
    };
};

const setup = (params: { anonymous?: boolean; lookup: Lookup }) => {
    const container = new Container();

    const getRepository = { execute: vi.fn().mockResolvedValue({ domain: "https://site.com" }) };
    const updateRepository = { execute: vi.fn().mockResolvedValue(true) };
    const starterKits = [{ id: "nextjs", label: "Next.js", config: "API_KEY=secret-token" }];

    container.registerInstance(IdentityContext, createIdentityContext(params) as any);
    FrontendPermissionsFeature.register(container);
    container.registerInstance(FrontendGetSettingsRepository, getRepository);
    container.registerInstance(FrontendUpdateSettingsRepository, updateRepository);
    container.registerInstance(StarterKitsProvider, { execute: async () => starterKits });
    container.register(GetSettingsUseCaseImpl);
    container.register(UpdateSettingsUseCaseImpl);

    return {
        getSettings: container.resolve(FrontendGetSettingsUseCase),
        updateSettings: container.resolve(FrontendUpdateSettingsUseCase),
        getRepository,
        updateRepository
    };
};

describe("Frontend settings authorization", () => {
    it("reads and updates settings when the permission is granted", async () => {
        const { getSettings, updateSettings, getRepository, updateRepository } = setup({
            lookup: "allowed"
        });

        const read = await getSettings.execute();
        expect(read.isOk()).toBe(true);
        expect(read.value.domain).toBe("https://site.com");
        expect(read.value.starterKits).toHaveLength(1);

        const update = await updateSettings.execute({ domain: "https://new.com" });
        expect(update.isOk()).toBe(true);

        expect(getRepository.execute).toHaveBeenCalledTimes(1);
        expect(updateRepository.execute).toHaveBeenCalledWith({ domain: "https://new.com" });
    });

    it("lets a signed-in user without the permission read the domain, but nothing else", async () => {
        const { getSettings, updateSettings, getRepository, updateRepository } = setup({
            lookup: "denied"
        });

        const read = await getSettings.execute();
        expect(read.isOk()).toBe(true);
        expect(read.value).toEqual({ domain: "https://site.com", starterKits: [] });

        const update = await updateSettings.execute({ domain: "https://evil.com" });
        expect(update.isFail()).toBe(true);
        expect(update.error).toBeInstanceOf(NotAuthorizedError);

        expect(getRepository.execute).toHaveBeenCalledTimes(1);
        expect(updateRepository.execute).not.toHaveBeenCalled();
    });

    it("denies an anonymous caller", async () => {
        const { getSettings, updateSettings, getRepository, updateRepository } = setup({
            anonymous: true,
            lookup: "allowed"
        });

        expect((await getSettings.execute()).isFail()).toBe(true);
        expect((await updateSettings.execute({ domain: "https://evil.com" })).isFail()).toBe(true);

        expect(getRepository.execute).not.toHaveBeenCalled();
        expect(updateRepository.execute).not.toHaveBeenCalled();
    });

    it("returns nothing and does not update when the permission lookup fails", async () => {
        const { getSettings, updateSettings, updateRepository } = setup({
            lookup: "rejected"
        });

        await expect(getSettings.execute()).rejects.toThrow("Permission lookup failed.");
        await expect(updateSettings.execute({ domain: "https://evil.com" })).rejects.toThrow(
            "Permission lookup failed."
        );

        expect(updateRepository.execute).not.toHaveBeenCalled();
    });
});
