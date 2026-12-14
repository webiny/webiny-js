import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ChangeMenuSlugFeature } from "./feature.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    ChangeMenuSlugFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return ChangeMenuSlugFeature.resolve(container).useCase.execute("group-1", "new-slug");
};

const group: MenuGroupData = {
    groupId: "group-1",
    rootMenuId: "root-1",
    slug: "de-copy",
    duplicating: false,
    slugLocked: false
};

describe("ChangeMenuSlugUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: { changeMenuSlug: { data: group, error: null } }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(group);
    });

    it("fails with the API's code and keeps its data", async () => {
        const container = withResponse(() => ({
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
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        const reason = error instanceof DomainError ? error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(error.is("NavigationMenus/MenuGroup/SlugLocked")).toBe(true);
        expect(error.message).toBe("Refused.");
        expect(error.data).toEqual({ id: "x" });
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
