import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ChangeMenuSlugGateway as GatewayAbstraction } from "./abstractions/index.js";
import { ChangeMenuSlugGateway } from "./ChangeMenuSlugGateway.js";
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
    container.register(ChangeMenuSlugGateway);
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
        await gateway.execute("group-1", "new-slug");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("ChangeMenuSlugGateway", () => {
    it("sends changeMenuSlug with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { changeMenuSlug: { data: group, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("group-1", "new-slug")).resolves.toEqual(group);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("changeMenuSlug(groupId: $groupId, slug: $slug)");
        expect(params.variables).toEqual({ groupId: "group-1", slug: "new-slug" });
        expect(params.query).toContain("slugLocked");
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                changeMenuSlug: {
                    data: null,
                    error: {
                        code: "NavigationMenus/MenuGroup/SlugLocked",
                        message: "Refused.",
                        data: { id: "x" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/MenuGroup/SlugLocked");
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
