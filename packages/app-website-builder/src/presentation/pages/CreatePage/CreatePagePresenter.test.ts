import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { FormModelFeature } from "@webiny/app-admin/features/formModel/feature.js";
import { IdentityContextFeature } from "@webiny/app-admin/features/security/IdentityContext/feature.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import type { IFormModel } from "@webiny/app-admin";
import { Page } from "~/domain/Page/Page.js";
import { CreatePageUseCase } from "~/features/pages/createPage/abstractions.js";
import { CreatePagePresenter as PresenterAbstraction } from "./abstractions.js";
import { CreatePagePresenter } from "./CreatePagePresenter.js";
import { PageTypeProvider } from "./PageTypeProvider.js";
import { StaticPageType } from "./StaticPageType.js";

function setup(execute: CreatePageUseCase.Interface["execute"]) {
    const notifications = {
        notify: vi.fn(),
        success: vi.fn(),
        warning: vi.fn(),
        error: vi.fn()
    };

    const container = new Container();
    IdentityContextFeature.register(container);
    FormModelFeature.register(container);
    container.register(StaticPageType);
    container.register(PageTypeProvider);
    container.register(CreatePagePresenter);
    container.registerInstance(CreatePageUseCase, { execute });
    container.registerInstance(Notifications, notifications as unknown as Notifications.Interface);

    const presenter = container.resolve(PresenterAbstraction);
    presenter.init("folder-1");

    // The dialog renders the form from the vm; the test fills it the way the user would.
    const form = (presenter as unknown as { form: IFormModel }).form;
    form.field("title").setValue("About us");
    form.field("path").setValue("/about-us");

    return { presenter, notifications };
}

describe("CreatePagePresenter.submit", () => {
    it("returns the created page", async () => {
        const page = Page.create({ id: "page-1#0001", entryId: "page-1" });
        const execute = vi.fn().mockResolvedValue(Result.ok(page));
        const { presenter, notifications } = setup(execute);

        const created = await presenter.submit();

        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute.mock.calls[0][0].location).toEqual({ folderId: "folder-1" });
        expect(created?.id).toBe("page-1#0001");
        expect(presenter.vm.loading).toBe(false);
        expect(notifications.error).not.toHaveBeenCalled();
    });

    it("shows the API's error, returns no page and stops loading when the create fails", async () => {
        const execute = vi.fn().mockResolvedValue(
            Result.fail(
                new DomainError({
                    code: "WebsiteBuilder/Page/ValidationError",
                    message: "Path already exists."
                })
            )
        );
        const { presenter, notifications } = setup(execute);

        const created = await presenter.submit();

        expect(created).toBeNull();
        expect(presenter.vm.loading).toBe(false);
        expect(notifications.error).toHaveBeenCalledWith({
            title: "Could not create the page.",
            description: "Path already exists."
        });
    });
});
