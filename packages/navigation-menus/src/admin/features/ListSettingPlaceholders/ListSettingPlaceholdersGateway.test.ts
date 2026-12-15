import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListSettingPlaceholdersGateway as GatewayAbstraction } from "./abstractions/index.js";
import { ListSettingPlaceholdersGateway } from "./ListSettingPlaceholdersGateway.js";

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute
    } as unknown as MainGraphQLClient.Interface);
    container.register(ListSettingPlaceholdersGateway);
    return container.resolve(GatewayAbstraction);
};

describe("ListSettingPlaceholdersGateway", () => {
    it("sends the key and context and maps nullable fields", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                listSettingPlaceholders: {
                    data: [
                        {
                            key: "slug",
                            label: "Slug",
                            kind: "field",
                            uniquePerEntry: null,
                            warning: null
                        },
                        {
                            key: "id",
                            label: "Id",
                            kind: "field",
                            uniquePerEntry: true,
                            warning: { code: "W", message: "Careful" }
                        }
                    ],
                    error: null
                }
            }
        });

        const result = await createGateway(execute).execute("cms.url.x", { a: 1 });

        expect(result).toEqual([
            { key: "slug", label: "Slug", kind: "field", uniquePerEntry: false, warning: null },
            {
                key: "id",
                label: "Id",
                kind: "field",
                uniquePerEntry: true,
                warning: { code: "W", message: "Careful" }
            }
        ]);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("listSettingPlaceholders");
        expect(params.variables).toEqual({ key: "cms.url.x", context: { a: 1 } });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                listSettingPlaceholders: {
                    data: null,
                    error: { code: "NavigationMenus/Menu/NotFound", message: "No.", data: { a: 1 } }
                }
            }
        });

        const error = await createGateway(execute)
            .execute("k", null)
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        if (!(error instanceof GatewayError)) {
            throw error;
        }
        expect(error.code).toBe("NavigationMenus/Menu/NotFound");
    });
});
