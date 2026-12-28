import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RebuildAllMenusFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    RebuildAllMenusFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return RebuildAllMenusFeature.resolve(container).useCase.execute();
};

describe("RebuildAllMenusUseCase", () => {
    it("returns an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: { rebuildAllMenus: { data: true, error: null } }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
    });

    it("fails with the API's code and keeps its data", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                rebuildAllMenus: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "Not authorized!",
                        data: { a: 1 }
                    }
                }
            }
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("NavigationMenus/Menu/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ a: 1 });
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
