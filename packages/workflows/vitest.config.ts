import { createTestConfig } from "../../testing";

/*
 * One vitest project for both halves of the package. It runs in node, because the API suites need
 * the storage-operations presets. Admin suites opt into jsdom per file with a
 * `// @vitest-environment jsdom` docblock.
 */
export default async () => {
    const { getPresets } = await import("@webiny/build-tools/testing/presets.js");
    const presets = await getPresets(
        ["@webiny/api-headless-cms", "storage-operations"],
        ["@webiny/api-core", "storage-operations"]
    );

    return createTestConfig({
        path: import.meta.dirname,
        presets: [
            ...presets,
            {
                setupFiles: [
                    `${import.meta.dirname}/__tests__/api/setup/resetTestFakes.ts`,
                    `${import.meta.dirname}/__tests__/admin/setup/setupDom.ts`
                ]
            }
        ],
        vitestConfig: {
            alias: [
                // `@webiny/icons` svgs become React components in a real build; vitest has no loader for them.
                {
                    find: /^@webiny\/icons\/.+\.svg$/,
                    replacement: `${import.meta.dirname}/__tests__/admin/setup/svgStub.tsx`
                }
            ]
        }
    });
};
