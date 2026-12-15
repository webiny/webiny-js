import { z } from "zod";
import { NavigationSettingsField } from "~/api/contracts/index.js";
import { MenuUrlSafety } from "~/api/contracts/index.js";

class BaseUrlSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "baseUrl";
    public readonly label = "Base URL";
    public readonly group = "Website";
    public readonly description = "Menus can override it; single nodes can't.";
    public readonly schema = z
        .string()
        .trim()
        .max(2048)
        .refine(BaseUrlSettingsFieldImpl.isAbsoluteHttpUrl, {
            message: "Base URL must be an absolute http(s) URL without a query or fragment."
        });

    private static isAbsoluteHttpUrl(value: string): boolean {
        if (!/^https?:\/\//i.test(value) || !MenuUrlSafety.isSafe(value)) {
            return false;
        }
        if (value.includes("?") || value.includes("#")) {
            return false;
        }
        try {
            return new URL(value).host !== "";
        } catch {
            return false;
        }
    }
}

export const BaseUrlSettingsField = NavigationSettingsField.createImplementation({
    implementation: BaseUrlSettingsFieldImpl,
    dependencies: []
});
