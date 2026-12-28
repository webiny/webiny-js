import { z } from "zod";

const extensionField = z.string().regex(/^[_A-Za-z][_0-9A-Za-z]*$/, "invalid extension field name");

export const getNavigationMenuSchema = z.object({
    slug: z.string().min(1, "slug is required"),
    language: z.string().min(1).optional(),
    extensionFields: z.array(extensionField).optional()
});
