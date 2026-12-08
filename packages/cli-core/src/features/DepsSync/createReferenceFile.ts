import { writeJsonFileSync } from "write-json-file";
import { IProjectModel } from "@webiny/project";
import { UiService } from "~/abstractions/services/index.js";
import { getDuplicatesFilePath } from "./paths.js";
import { getReferencesFilePath } from "./paths.js";
import type { IDependencyCollection } from "./types.js";
import type { IDependencyTree } from "./types.js";

export interface ICreateReferenceFileDi {
    uiService: UiService.Interface;
}

export const createReferenceFile = (
    project: IProjectModel,
    tree: IDependencyTree,
    di: ICreateReferenceFileDi
): void => {
    const refsFilePath = getReferencesFilePath(project);
    const dupesFilePath = getDuplicatesFilePath(project);

    const { uiService: ui } = di;
    if (tree.references.length === 0) {
        ui.info("No references found.");
        return;
    }

    const json: IDependencyCollection = {
        dependencies: tree.dependencies,
        devDependencies: tree.devDependencies,
        peerDependencies: tree.peerDependencies,
        resolutions: tree.resolutions,
        references: tree.references
    };

    ui.info(`Creating %s...`, refsFilePath);
    writeJsonFileSync(refsFilePath, json, {
        indent: 0
    });

    ui.info(`Creating %s...`, dupesFilePath);

    writeJsonFileSync(dupesFilePath, tree.duplicates, {
        indent: 0
    });
};
