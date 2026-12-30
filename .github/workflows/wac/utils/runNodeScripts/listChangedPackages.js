import fs from "fs";

// The list comes through stdin, because a large PR does not fit in a command argument.
const detectedChangedFilesString = fs.readFileSync(0, "utf8");
const detectedChangedFiles = JSON.parse(detectedChangedFilesString);

const changedPackages = detectedChangedFiles
    .filter(path => path.startsWith("packages/"))
    .reduce((acc, item) => {
        const [, packageName] = item.split("/");
        acc.add(packageName);
        return acc;
    }, new Set());

console.log(JSON.stringify(Array.from(changedPackages)));
