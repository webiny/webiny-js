import { parseUrlTemplate } from "./parseUrlTemplate.js";
import type { UrlTemplateKey } from "./types.js";
import type { UrlTemplateValidation } from "./types.js";
import type { UrlTemplateValidationOptions } from "./types.js";
import type { UrlTemplateWarning } from "./types.js";

export function validateUrlTemplate(
    template: string,
    options: UrlTemplateValidationOptions = {}
): UrlTemplateValidation {
    const parsed = parseUrlTemplate(template);
    const errors = [...parsed.errors];
    const warnings: UrlTemplateWarning[] = [];
    const placeholders = parsed.parts.flatMap(part =>
        part.type === "placeholder" ? [part.placeholder] : []
    );

    if (errors.length > 0 || !options.keys) {
        return { errors, warnings, placeholders };
    }

    const known = new Map<string, UrlTemplateKey>(options.keys.map(key => [key.name, key]));
    const warned = new Set<string>();
    let hasUnique = false;
    let hasUnknown = false;

    for (const placeholder of placeholders) {
        const key = known.get(placeholder.key);
        if (!key) {
            hasUnknown = true;
            if (!options.allowUnknownKeys) {
                errors.push(`Unknown placeholder "${placeholder.key}".`);
            }
            continue;
        }
        if (key.kind === "text" && placeholder.format) {
            errors.push(`"${key.name}" is not a date: remove ":date".`);
        }
        if (key.kind === "date" && !placeholder.format) {
            errors.push(`"${key.name}" is a date: use {${key.name}:date}.`);
        }
        if (key.uniquePerEntry) {
            hasUnique = true;
        }
        if (key.warning && !warned.has(key.name)) {
            warned.add(key.name);
            warnings.push(key.warning);
        }
    }

    if (options.requireUniqueKey && !hasUnique && !hasUnknown) {
        warnings.push({
            code: "noUniquePlaceholder",
            message: "Every entry gets the same URL: use a placeholder that is unique per entry."
        });
    }

    return { errors, warnings, placeholders };
}
