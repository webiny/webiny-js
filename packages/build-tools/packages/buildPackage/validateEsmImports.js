import fs from "fs";
import { join } from "path";
import glob from "fast-glob";
import chalk from "chalk";
import { getModuleSpecifiers } from "./getModuleSpecifiers.js";

export const validateEsmImports = async ({ cwd }) => {
    console.log("Validating ESM imports...");

    const pattern = join(cwd, "src/**/*.{js,ts,tsx}").replace(/\\/g, "/");
    const files = glob.sync(pattern, {
        absolute: true,
        onlyFiles: true
    });

    const errors = [];

    for (const filePath of files) {
        const content = await fs.promises.readFile(filePath, "utf8");
        for (const spec of getModuleSpecifiers(filePath, content)) {
            validateImportSpec(spec, filePath, errors);
        }
    }

    if (errors.length > 0) {
        const invalidFiles = [...new Set(errors.map(e => e.file))];
        const errorMessage = [
            chalk.red("ESM import validation failed."),
            `Found ${errors.length} invalid import(s) in ${invalidFiles.length} file(s):`,
            "",
            ...errors.map(e => {
                const relativePath = e.file.replace(cwd, "").replace(/^[\/\\]/, "");
                return `  ${chalk.red("-")} "${chalk.red(e.spec)}" in "${chalk.red(relativePath)}"`;
            })
        ].join("\n");
        throw new Error(errorMessage);
    } else {
        console.log("All ESM imports are valid.");
    }
};

function validateImportSpec(spec, file, errors) {
    if (spec.startsWith("~") || spec.startsWith("./") || spec.startsWith("../")) {
        // Extract the file extension from the import path
        const lastDotIndex = spec.lastIndexOf(".");
        const lastSlashIndex = Math.max(spec.lastIndexOf("/"), spec.lastIndexOf("\\"));
        const hasExtension = lastDotIndex > lastSlashIndex;

        // If there's no extension, it should have .js
        if (!hasExtension) {
            const relativePath = file.replace(process.cwd(), "").replace(/^[\/\\]/, "");
            const errorMsg = chalk.red(
                `- Missing .js extension in import "${spec}" in ${relativePath}`
            );
            console.error(errorMsg);
            errors.push({ file, spec, reason: "missing extension" });
        }
    }
}
