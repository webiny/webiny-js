import { z } from "zod";

/** Most languages the stored settings may hold in total. */
export const MAX_SETTINGS_LANGUAGES = 100;

const LanguageCodeSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,34}$/);
const SettingsMapSchema = z.record(z.string(), z.unknown());

export const UpdateNavigationSettingsInputSchema = z
    .object({
        hash: z.string().min(1),
        global: SettingsMapSchema.nullish(),
        languages: z
            .record(LanguageCodeSchema, SettingsMapSchema.nullable())
            .refine(languages => Object.keys(languages).length <= MAX_SETTINGS_LANGUAGES, {
                message: `At most ${MAX_SETTINGS_LANGUAGES} languages can be updated at once.`
            })
            .optional()
    })
    .strict();
