import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { FormModelFactory } from "@webiny/app-admin";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { Redirect } from "~/domain/Redirect/Redirect.js";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import { CreateRedirectUseCase } from "~/features/redirects/createRedirect/CreateRedirectUseCase.js";
import { CreateRedirectRepository } from "~/features/redirects/createRedirect/CreateRedirectRepository.js";
import { CreateRedirectGateway } from "~/features/redirects/createRedirect/CreateRedirectGateway.js";
import { UpdateRedirectUseCase } from "~/features/redirects/updateRedirect/UpdateRedirectUseCase.js";
import { UpdateRedirectRepository } from "~/features/redirects/updateRedirect/UpdateRedirectRepository.js";
import { UpdateRedirectGateway } from "~/features/redirects/updateRedirect/UpdateRedirectGateway.js";
import { GetRedirectUseCase } from "~/features/redirects/getRedirect/GetRedirectUseCase.js";
import { GetRedirectRepository } from "~/features/redirects/getRedirect/GetRedirectRepository.js";
import { CreateRedirectPresenter as CreateAbstraction } from "./abstractions.js";
import { EditRedirectPresenter as EditAbstraction } from "./abstractions.js";
import { CreateRedirectPresenter } from "./CreateRedirectPresenter.js";
import { EditRedirectPresenter } from "./EditRedirectPresenter.js";

const FORM_DATA = {
    redirectFrom: "/taken",
    redirectTo: "/target",
    redirectType: "permanent",
    isEnabled: true
};

const EXISTING = {
    id: "redirect-1",
    location: { folderId: "root" },
    redirectFrom: "/old",
    redirectTo: "/new",
    redirectType: "permanent",
    isEnabled: true
};

const API_ERROR = {
    code: "WebsiteBuilder/Redirect/ValidationError",
    message: 'Redirect validation error: A redirect from "/taken" already exists.',
    data: null
};

/*
 * The presenters run on the real use cases, repositories and gateways. Only the GraphQL client
 * is mocked: it answers with the given envelope for any operation.
 */
function setup(envelope: Record<string, unknown>) {
    const client = {
        execute: vi.fn(async ({ query }: { query: string }) => {
            const operation = query.includes("createRedirect(")
                ? "createRedirect"
                : "updateRedirect";
            return { websiteBuilder: { [operation]: envelope } };
        })
    } as unknown as MainGraphQLClient.Interface;

    const notifications = {
        error: vi.fn(),
        success: vi.fn(),
        warning: vi.fn(),
        notify: vi.fn(),
        getNotifications: vi.fn(() => []),
        remove: vi.fn()
    };

    const setData = vi.fn();
    const cache = new ListCache<Redirect>("id");
    cache.addItems([Redirect.create(EXISTING)]);

    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.registerInstance(RedirectsListCache, cache);
    container.registerInstance(Notifications, notifications);
    container.registerInstance(FormModelFactory, {
        create: () => ({ vm: {}, setData, submit: vi.fn(async () => FORM_DATA) })
    } as unknown as FormModelFactory.Interface);
    container.register(CreateRedirectGateway).inSingletonScope();
    container.register(CreateRedirectRepository).inSingletonScope();
    container.register(CreateRedirectUseCase);
    container.register(UpdateRedirectGateway).inSingletonScope();
    container.register(UpdateRedirectRepository).inSingletonScope();
    container.register(UpdateRedirectUseCase);
    container.register(GetRedirectRepository).inSingletonScope();
    container.register(GetRedirectUseCase);
    container.register(CreateRedirectPresenter);
    container.register(EditRedirectPresenter);

    return {
        cache,
        notifications,
        setData,
        create: container.resolve(CreateAbstraction),
        edit: container.resolve(EditAbstraction)
    };
}

describe("Redirect dialogs", () => {
    let errorEnvelope: Record<string, unknown>;

    beforeEach(() => {
        errorEnvelope = { data: null, error: API_ERROR };
    });

    describe("create", () => {
        it("shows the API's error, keeps the dialog open and adds no redirect", async () => {
            const { create, notifications, cache } = setup(errorEnvelope);
            create.init("root");

            const saved = await create.save();

            expect(saved).toBe(false);
            expect(notifications.error).toHaveBeenCalledWith({
                title: "Could not create the redirect.",
                description: API_ERROR.message
            });
            expect(create.vm.loading).toBeNull();
            expect(cache.getItems().map(item => item.id)).toEqual(["redirect-1"]);
        });

        it("creates the redirect and closes the dialog", async () => {
            const { create, notifications, cache } = setup({
                data: { ...FORM_DATA, id: "redirect-2", location: { folderId: "root" } },
                error: null
            });
            create.init("root");

            const saved = await create.save();

            expect(saved).toBe(true);
            expect(notifications.error).not.toHaveBeenCalled();
            expect(cache.getItems().map(item => item.id)).toContain("redirect-2");
        });
    });

    describe("edit", () => {
        it("loads the redirect from the list into the form", async () => {
            const { edit, setData } = setup(errorEnvelope);

            await edit.loadRedirect("redirect-1");

            expect(edit.vm.redirect?.id).toBe("redirect-1");
            expect(edit.vm.loading).toBeNull();
            expect(setData).toHaveBeenCalledWith({
                redirectFrom: "/old",
                redirectTo: "/new",
                redirectType: "permanent",
                isEnabled: true
            });
        });

        it("has no redirect to save when it isn't in the list", async () => {
            const { edit } = setup(errorEnvelope);

            await edit.loadRedirect("missing");

            expect(edit.vm.redirect).toBeNull();
            expect(await edit.save()).toBe(false);
        });

        it("shows the API's error and keeps the dialog open when saving fails", async () => {
            const { edit, notifications, cache } = setup(errorEnvelope);
            await edit.loadRedirect("redirect-1");

            const saved = await edit.save();

            expect(saved).toBe(false);
            expect(notifications.error).toHaveBeenCalledWith({
                title: "Could not save the redirect.",
                description: API_ERROR.message
            });
            expect(cache.getItem(item => item.id === "redirect-1")?.redirectFrom).toBe("/old");
        });
    });
});
