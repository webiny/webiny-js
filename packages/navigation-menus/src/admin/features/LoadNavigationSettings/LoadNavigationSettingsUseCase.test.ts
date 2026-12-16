import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LoadNavigationSettingsFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    LoadNavigationSettingsFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return LoadNavigationSettingsFeature.resolve(container).useCase.execute();
};

describe("LoadNavigationSettingsUseCase", () => {
    it("returns the settings, hash and fields as an ok Result", async () => {
        const settings = { global: { baseUrl: "x" }, languages: {} };
        const fields = [{ key: "baseUrl", label: "Base URL", group: "URLs", description: null }];
        const container = withResponse(() => ({
            navigationMenus: {
                getSettings: { data: { settings, hash: "h" }, error: null },
                listSettingsFields: { data: fields, error: null }
            }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ settings, hash: "h", fields });
    });

    it("fails with the API's code and keeps its data", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                getSettings: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "Not authorized!",
                        data: { a: 1 }
                    }
                },
                listSettingsFields: { data: [], error: null }
            }
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        const reason = result.error instanceof DomainError ? result.error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("NavigationMenus/Menu/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ a: 1 });
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
    });
});
