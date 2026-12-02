/**
 * DRAFT - API sketch for fields on the menu itself (not on its items).
 * The `webiny/api/navigation-menus` export does not exist yet; this file does not compile.
 *
 * These fields are added to the `NavigationMenu` private model, next to the
 * built-in `name`, `slug` and `tree` fields.
 */
import { NavigationMenu } from "webiny/api/navigation-menus";

class NavigationMenuFieldsImpl implements NavigationMenu.Interface {
    execute(extension: NavigationMenu.Extension) {
        const { fields } = extension;

        fields.add("location", field =>
            field
                .text()
                .label("Location")
                .renderer("select")
                .predefinedValues([
                    { label: "Header", value: "header" },
                    { label: "Footer", value: "footer" },
                    { label: "Mobile", value: "mobile" }
                ])
        );

        fields.add("maxDepth", field =>
            field.number().label("Max depth").description("Deepest allowed nesting level.").gte(1)
        );
    }
}

export default NavigationMenu.createImplementation({
    implementation: NavigationMenuFieldsImpl,
    dependencies: []
});
