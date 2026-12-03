import { z } from "zod";
import { NavigationSettingsField } from "@webiny/api-core/features/navigationMenus/index.js";

class TrailingSlashSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "trailingSlash";
    public readonly label = "Trailing slash";
    public readonly group = "Website";
    public readonly description =
        "Add or remove the slash at the end of URLs built from paths; links entered in full are left alone.";
    public readonly schema = z.enum(["leave", "add", "remove"]);
}

export const TrailingSlashSettingsField = NavigationSettingsField.createImplementation({
    implementation: TrailingSlashSettingsFieldImpl,
    dependencies: []
});
