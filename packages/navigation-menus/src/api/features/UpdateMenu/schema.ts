import { z } from "zod";
import { MAX_SETTINGS_KEYS } from "~/api/domain/settings.js";
import { MAX_SETTINGS_KEYS_MESSAGE } from "~/api/domain/settings.js";

export const MenuEditTokenSchema = z.object({
    systemStamp: z.string().nullable(),
    savedOn: z.string().min(1),
    latestRevisionId: z.string().min(1),
    publishedRevisionId: z.string().nullable()
});

export const UpdateMenuInputSchema = z
    .object({
        menuId: z.string().min(1),
        token: MenuEditTokenSchema,
        title: z.string().trim().min(1, "Title is required.").max(200).nullish(),
        tree: z.array(z.unknown()).nullish(),
        // `null` clears the menu settings.
        settings: z
            .record(z.string(), z.unknown())
            .refine(settings => Object.keys(settings).length <= MAX_SETTINGS_KEYS, {
                message: MAX_SETTINGS_KEYS_MESSAGE
            })
            .nullish()
    })
    .strict();
