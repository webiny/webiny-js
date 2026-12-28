import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { CreatePageRevisionFromUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { DeletePageRevisionUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { DeletePageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { MovePageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { RestorePageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { TrashPageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { UnpublishPageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { TranslatePageUseCase } from "@webiny/api-website-builder/features/pages/TranslatePage/index.js";
import { useHandler } from "./helpers/useHandler.js";
import { createLanguage } from "./helpers/createLanguage.js";

let triggered: string[][] = [];

class RecordingWatchTrigger implements NavigationMenuWatchTrigger.Interface {
    async execute(watchIds: string[]): Promise<void> {
        triggered.push(watchIds);
    }
}

describe("page events trigger navigation menu rebuilds", () => {
    let context: ApiCoreContext;

    const unwrap = <T>(result: { isFail(): boolean; error?: unknown; value?: T }): T => {
        if (result.isFail()) {
            throw result.error;
        }
        const value = result.value as T;
        return value;
    };

    const createPage = async () => {
        return unwrap(
            await context.container.resolve(CreatePageUseCase).execute({
                properties: { title: "Page", path: "/page", language: "en" },
                metadata: {},
                bindings: {},
                elements: [],
                location: { folderId: "root" }
            })
        );
    };

    const publish = async (id: string) => {
        unwrap(await context.container.resolve(PublishPageUseCase).execute({ id }));
    };

    beforeEach(async () => {
        triggered = [];
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerInstance(
                        NavigationMenuWatchTrigger,
                        new RecordingWatchTrigger()
                    );
                }
            ]
        }).handler();
        await createLanguage(context, { name: "English", code: "en" });
        await createLanguage(context, { name: "German", code: "de" });
    });

    it("should trigger on publish", async () => {
        const page = await createPage();
        triggered = [];

        await publish(page.id);

        expect(triggered).toEqual([[`wbPage:${page.entryId}`, "wbPages:any"]]);
    });

    it("should trigger on unpublish", async () => {
        const page = await createPage();
        await publish(page.id);
        triggered = [];

        unwrap(await context.container.resolve(UnpublishPageUseCase).execute({ id: page.id }));

        expect(triggered).toEqual([[`wbPage:${page.entryId}`, "wbPages:any"]]);
    });

    it("should trigger on trash and on restore", async () => {
        const page = await createPage();
        await publish(page.id);
        triggered = [];

        unwrap(await context.container.resolve(TrashPageUseCase).execute({ id: page.id }));
        expect(triggered).toEqual([[`wbPage:${page.entryId}`, "wbPages:any"]]);

        triggered = [];
        unwrap(await context.container.resolve(RestorePageUseCase).execute({ id: page.id }));
        expect(triggered).toEqual([[`wbPage:${page.entryId}`, "wbPages:any"]]);
    });

    it("should trigger on delete", async () => {
        const page = await createPage();
        unwrap(await context.container.resolve(TrashPageUseCase).execute({ id: page.id }));
        triggered = [];

        unwrap(await context.container.resolve(DeletePageUseCase).execute({ id: page.id }));

        expect(triggered).toEqual([[`wbPage:${page.entryId}`, "wbPages:any"]]);
    });

    it("should trigger on move", async () => {
        const page = await createPage();
        triggered = [];

        unwrap(
            await context.container
                .resolve(MovePageUseCase)
                .execute({ id: page.id, folderId: "root" })
        );

        expect(triggered).toEqual([[`wbPage:${page.entryId}`, "wbPages:any"]]);
    });

    it("should include the translation root id for a translated page", async () => {
        const root = await createPage();
        await publish(root.id);
        const de = unwrap(
            await context.container
                .resolve(TranslatePageUseCase)
                .execute({ pageId: root.id, languageCode: "de", folderId: "de-folder" })
        );
        triggered = [];

        await publish(de.id);

        expect(triggered).toEqual([
            [`wbPage:${de.entryId}`, `wbPage:${root.entryId}`, "wbPages:any"]
        ]);
    });

    it("should not trigger when a draft revision is deleted", async () => {
        const page = await createPage();
        await publish(page.id);
        const draft = unwrap(
            await context.container.resolve(CreatePageRevisionFromUseCase).execute({ id: page.id })
        );
        triggered = [];

        unwrap(
            await context.container.resolve(DeletePageRevisionUseCase).execute({ id: draft.id })
        );

        expect(triggered).toEqual([]);
    });

    it("should trigger when the published revision is deleted", async () => {
        const page = await createPage();
        await publish(page.id);
        unwrap(
            await context.container.resolve(CreatePageRevisionFromUseCase).execute({ id: page.id })
        );
        triggered = [];

        unwrap(await context.container.resolve(DeletePageRevisionUseCase).execute({ id: page.id }));

        expect(triggered).toEqual([[`wbPage:${page.entryId}`, "wbPages:any"]]);
    });
});
