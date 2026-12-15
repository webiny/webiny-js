import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { RestoreMenuNodesInput } from "./abstractions/index.js";
import { RestoreMenuNodesFeature } from "./feature.js";

const token: MenuEditToken = {
    systemStamp: null,
    savedOn: "2026-01-01T00:00:00.000Z",
    latestRevisionId: "menu-1#0001",
    publishedRevisionId: null
};

const input: RestoreMenuNodesInput = { menuId: "menu-1", nodeIds: ["n1"], token };

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    RestoreMenuNodesFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return RestoreMenuNodesFeature.resolve(container).useCase.execute(input);
};

describe("RestoreMenuNodesUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                restoreMenuNodes: {
                    data: {
                        menu: { id: "menu-1#0002", menuId: "menu-1" },
                        token: { savedOn: "2026-01-02T00:00:00.000Z" },
                        warnings: [],
                        syncModeChanged: null
                    },
                    error: null
                }
            }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            menu: { id: "menu-1#0002", menuId: "menu-1" },
            token: { savedOn: "2026-01-02T00:00:00.000Z" },
            warnings: [],
            syncModeChanged: null
        });
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = { cause: "editor", savedBy: "Jane", savedOn: "2026-01-02T00:00:00.000Z" };
        const container = withResponse(() => ({
            navigationMenus: {
                restoreMenuNodes: {
                    data: null,
                    error: { code: "NavigationMenus/Menu/Stale", message: "The API refused.", data }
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
        expect(error.is("NavigationMenus/Menu/Stale")).toBe(true);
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
