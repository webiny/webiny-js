import { PageSettingsGroupModifier } from "../PageSettings/abstractions.js";
import { LayoutsRepository } from "~/features/layouts/index.js";
import { ListLayoutsUseCase } from "~/features/layouts/index.js";
import { LayoutIdentity } from "~/domain/Layout/index.js";

/**
 * Pick the layout the page is rendered in: a published source layout. Without one, the frontend renders
 * the page in its own layout.
 */
class PageLayoutSettingsImpl implements PageSettingsGroupModifier.Interface {
    group = "general";

    constructor(
        private listLayouts: ListLayoutsUseCase.Interface,
        private layouts: LayoutsRepository.Interface
    ) {}

    modifyForm(form: PageSettingsGroupModifier.FormBuilder): void {
        // A failure leaves the layouts as they are: without them, there's nothing to pick from.
        void this.listLayouts.execute();

        form.fields(fields => ({
            layout: fields
                .text()
                .label("Layout")
                .description(
                    "Rendered around the page content, in the page's language. Build and publish layouts in Website Builder > Layouts."
                )
                .options(() =>
                    this.layouts.layouts
                        .map(layout => ({ layout, identity: LayoutIdentity.from(layout) }))
                        .filter(({ identity }) => identity.canBePicked())
                        .map(({ layout, identity }) => ({
                            label: identity.title(),
                            value: layout.entryId
                        }))
                )
        }));

        form.layout(layout => [layout.row("layout")]);
    }

    mapToForm(document: PageSettingsGroupModifier.PageDocument) {
        return { layout: document.properties?.layout ?? null };
    }

    mapFromForm(formData: Record<string, any>, document: PageSettingsGroupModifier.PageDocument) {
        document.properties.layout = formData.layout || null;
    }
}

export const PageLayoutSettings = PageSettingsGroupModifier.createImplementation({
    implementation: PageLayoutSettingsImpl,
    dependencies: [ListLayoutsUseCase, LayoutsRepository]
});
