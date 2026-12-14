import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListMenuSummariesFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    ListMenuSummariesFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return ListMenuSummariesFeature.resolve(container).useCase.execute();
};

describe("ListMenuSummariesUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                listMenuSummaries: { data: { items: [], truncated: true }, error: null }
            }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ items: [], truncated: true });
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = { originalMessage: "Table is gone." };
        const container = withResponse(() => ({
            navigationMenus: {
                listMenuSummaries: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/PersistenceError",
                        message: "The API refused.",
                        data
                    }
                }
            }
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        const reason = error instanceof DomainError ? error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("The API refused.");
        expect(error.is("NavigationMenus/Menu/PersistenceError")).toBe(true);
        expect(error.data).toEqual(data);
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });
});
