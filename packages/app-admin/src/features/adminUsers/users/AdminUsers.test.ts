import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { UserNotFoundError } from "~/domain/adminUser/errors.js";
import { CreateUserFeature } from "./createUser/feature.js";
import { GetUserFeature } from "./getUser/feature.js";
import { ListUsersFeature } from "./listUsers/feature.js";
import { DeleteUserFeature } from "./deleteUser/feature.js";

const user = {
    id: "user-1",
    email: "person@example.com",
    firstName: "Some",
    lastName: "Person",
    avatar: null,
    createdOn: "2026-10-22T00:00:00.000Z",
    external: false
};

// Answers every GraphQL request with the given `adminUsers` payload, or throws the given error.
function setup(answer: { adminUsers?: Record<string, unknown>; error?: unknown }) {
    const container = new Container();
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            return { adminUsers: answer.adminUsers } as any;
        }
    };
    container.registerInstance(MainGraphQLClient, client);
    CreateUserFeature.register(container);
    GetUserFeature.register(container);
    ListUsersFeature.register(container);
    DeleteUserFeature.register(container);

    return {
        createUser: CreateUserFeature.resolve(container).useCase,
        getUser: GetUserFeature.resolve(container).useCase,
        listUsers: ListUsersFeature.resolve(container).useCase,
        deleteUser: DeleteUserFeature.resolve(container).useCase
    };
}

describe("Admin users", () => {
    it("returns the created user", async () => {
        const { createUser } = setup({ adminUsers: { user: { data: user, error: null } } });

        const result = await createUser.execute({ data: { email: user.email } });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(user);
    });

    it("fails with the API's error code, message and data when the API answers with an error", async () => {
        const { createUser } = setup({
            adminUsers: {
                user: {
                    data: null,
                    error: {
                        code: "Cognito/Account/ExistsInOtherTenant",
                        message: "This email already has an account in another tenant.",
                        data: { email: user.email }
                    }
                }
            }
        });

        const result = await createUser.execute({ data: { email: user.email } });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("Cognito/Account/ExistsInOtherTenant");
        expect(result.error.message).toBe("This email already has an account in another tenant.");
        expect(result.error.data).toEqual({ email: user.email });
        expect(result.error.is("Cognito/Account/ExistsInOtherTenant")).toBe(true);
        expect(result.error.is("Security/AdminUser/EmailTaken")).toBe(false);
    });

    it("fails with the API's error when deleting the user is refused", async () => {
        const { deleteUser } = setup({
            adminUsers: {
                deleteUser: {
                    data: null,
                    error: {
                        code: "Security/AdminUser/CannotDeleteOwnAccount",
                        message: "You can't delete your own user account.",
                        data: null
                    }
                }
            }
        });

        const result = await deleteUser.execute({ id: user.id });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Security/AdminUser/CannotDeleteOwnAccount")).toBe(true);
        expect(result.error.message).toBe("You can't delete your own user account.");
    });

    it("fails with UserNotFoundError when the API returns no user", async () => {
        const { getUser } = setup({ adminUsers: { user: { data: null, error: null } } });

        const result = await getUser.execute({ id: "missing" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(UserNotFoundError);
        expect(result.error.is("Security/AdminUser/NotFound")).toBe(true);
        if (result.error.is("Security/AdminUser/NotFound")) {
            expect(result.error.data.id).toBe("missing");
        }
    });

    it("fails with the default gateway code when the request itself fails", async () => {
        const { listUsers } = setup({ error: new Error("Network error: Failed to fetch") });

        const result = await listUsers.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("Core/Error/Unknown");
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("lists the users", async () => {
        const { listUsers } = setup({ adminUsers: { users: { data: [user], error: null } } });

        const result = await listUsers.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([user]);
    });
});
