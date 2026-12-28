import { parseSync } from "oxc-parser";

const STRING_LITERAL = /^(["'])(.*)\1$/s;

export const getModuleSpecifiers = (filePath, content) => {
    const { staticImports, staticExports, dynamicImports } = parseSync(filePath, content).module;
    const specifiers = new Set();

    for (const staticImport of staticImports) {
        specifiers.add(staticImport.moduleRequest.value);
    }

    for (const staticExport of staticExports) {
        for (const entry of staticExport.entries) {
            if (entry.moduleRequest) {
                specifiers.add(entry.moduleRequest.value);
            }
        }
    }

    for (const dynamicImport of dynamicImports) {
        const { start, end } = dynamicImport.moduleRequest;
        const literal = content.slice(start, end).match(STRING_LITERAL);
        if (literal) {
            specifiers.add(literal[2]);
        }
    }

    return specifiers;
};
