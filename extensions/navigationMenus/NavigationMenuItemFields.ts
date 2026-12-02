/**
 * DRAFT - API sketch for the navigation-menus custom fields extension.
 * The `webiny/api/navigation-menus` export does not exist yet; this file does not compile.
 *
 * Every field added here ends up on each menu item (inside the menu's `tree` JSON).
 * From the definitions we derive:
 *  - the zod schema used to validate items on write,
 *  - the admin form shown when editing an item.
 */
import { NavigationMenuItemExtension } from "webiny/api/navigation-menus";

class NavigationMenuItemFieldsImpl implements NavigationMenuItemExtension.Interface {
    execute(extension: NavigationMenuItemExtension.Extension) {
        const { fields } = extension;

        // Simple text field.
        fields.add("icon", field =>
            field.text().label("Icon").description("Icon name, e.g. `home`.")
        );

        // Validation: required + max length.
        fields.add("cssClass", field =>
            field.text().label("CSS class").required().maxLength(50, "Max 50 characters.")
        );

        // Allowed values + renderer.
        fields.add("badge", field =>
            field
                .text()
                .label("Badge")
                .renderer("select")
                .predefinedValues([
                    { label: "None", value: "" },
                    { label: "New", value: "new" },
                    { label: "Sale", value: "sale" }
                ])
        );

        // Field only available on a specific item type.
        fields.add(
            "openInNewTab",
            field => field.boolean().label("Open in new tab").defaultValue(false),
            {
                itemTypes: ["externalUrl"]
            }
        );

        // Admin form layout (optional; defaults to one field per row).
        extension.layout([["icon", "cssClass"], ["badge"], ["openInNewTab"]]);
    }
}

export default NavigationMenuItemExtension.createImplementation({
    implementation: NavigationMenuItemFieldsImpl,
    dependencies: []
});
