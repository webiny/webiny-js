import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { DuplicateMenuGroupGateway as GatewayAbstraction } from "./abstractions/index.js";
import { DuplicateMenuGroupGateway } from "./DuplicateMenuGroupGateway.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(DuplicateMenuGroupGateway);
    return container.resolve(GatewayAbstraction);
};

const group: MenuGroupData = {
    groupId: "group-1",
    rootMenuId: "root-1",
    slug: "de-copy",
    duplicating: false,
    slugLocked: false
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute({ menuId: "menu-1", slug: "main-2", title: "Main 2" });
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("DuplicateMenuGroupGateway", () => {
    it("sends duplicateMenuGroup with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { duplicateMenuGroup: { data: group, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(
            gateway.execute({ menuId: "menu-1", slug: "main-2", title: "Main 2" })
        ).resolves.toEqual(group);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain(
            "duplicateMenuGroup(menuId: $menuId, slug: $slug, title: $title)"
        );
        expect(params.variables).toEqual({ menuId: "menu-1", slug: "main-2", title: "Main 2" });
        expect(params.query).toContain("slugLocked");
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                duplicateMenuGroup: {
                    data: null,
                    error: {
                        code: "NavigationMenus/MenuGroup/SlugTaken",
                        message: "Refused.",
                        data: { id: "x" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/MenuGroup/SlugTaken");
        expect(error.data).toEqual({ id: "x" });
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
