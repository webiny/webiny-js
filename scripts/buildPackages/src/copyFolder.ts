import fs from "node:fs";
import path from "node:path";

export function copyFolder(from: string, to: string) {
    fs.mkdirSync(to, { recursive: true });

    const entries = fs.readdirSync(from, { withFileTypes: true });
    for (const entry of entries) {
        const source = path.join(from, entry.name);
        const target = path.join(to, entry.name);

        if (entry.isDirectory()) {
            copyFolder(source, target);
            continue;
        }

        // Not `fs.copyFile`: on XFS it takes about 1 ms for each file that was just written.
        const content = fs.readFileSync(source);
        const { mode } = fs.statSync(source);
        fs.writeFileSync(target, content, { mode });
    }
}
