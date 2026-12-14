import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListMenuRevisionsFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    ListMenuRevisionsFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return ListMenuRevisionsFeature.resolve(container).useCase.execute("menu-1");
};

describe("ListMenuRevisionsUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                listMenuRevisions: {
                    data: [
                        {
                            id: "menu-1#0001",
                            version: 1,
                            status: "draft",
                            savedOn: "2026-01-01T00:00:00.000Z",
                            savedBy: null
                        }
                    ],
                    error: null
                }
            }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([
            {
                id: "menu-1#0001",
                version: 1,
                status: "draft",
                savedOn: "2026-01-01T00:00:00.000Z",
                savedBy: null
            }
        ]);
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = { originalMessage: "Table is gone." };
        const container = withResponse(() => ({
            navigationMenus: {
                listMenuRevisions: {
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

    it("fails with NavigationMenus/Menu/NotFound when the API returns no data", async () => {
        const container = withResponse(() => ({
            navigationMenus: { listMenuRevisions: { data: null, error: null } }
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("NavigationMenus/Menu/NotFound")).toBe(true);
    });
});
