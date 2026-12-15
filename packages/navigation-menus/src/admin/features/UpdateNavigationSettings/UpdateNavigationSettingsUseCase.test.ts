import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { NavigationSettingsStaleError } from "~/admin/domain/errors.js";
import type { UpdateNavigationSettingsInput } from "./abstractions/index.js";
import { UpdateNavigationSettingsFeature } from "./feature.js";

const input: UpdateNavigationSettingsInput = { hash: "h1", global: { baseUrl: "x" } };

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    UpdateNavigationSettingsFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return UpdateNavigationSettingsFeature.resolve(container).useCase.execute(input);
};

const failWith = (code: string, data: unknown): Container => {
    return withResponse(() => ({
        navigationMenus: {
            updateSettings: { data: null, error: { code, message: "Failed.", data } }
        }
    }));
};

describe("UpdateNavigationSettingsUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const data = {
            settings: { global: { baseUrl: "x" }, languages: {} },
            hash: "h2",
            warnings: []
        };
        const container = withResponse(() => ({
            navigationMenus: { updateSettings: { data, error: null } }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(data);
    });

    it("reads NavigationMenus/Settings/Stale as the stale error", async () => {
        const result = await execute(failWith("NavigationMenus/Settings/Stale", null));

        expect(result.isFail()).toBe(true);
        expect(result.error.is(new NavigationSettingsStaleError().code)).toBe(true);
        expect(result.error.is("NavigationMenus/Settings/Stale")).toBe(true);
    });

    it("keeps the issues of a validation error", async () => {
        const data = { issues: [{ path: "global.baseUrl", code: "X", message: "Bad" }] };

        const result = await execute(failWith("NavigationMenus/Menu/ValidationError", data));

        expect(result.isFail()).toBe(true);
        expect(result.error.is("NavigationMenus/Menu/ValidationError")).toBe(true);
        expect(result.error.data).toEqual(data);
        const reason = result.error instanceof DomainError ? result.error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(container);

        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
    });
});
