import type { Container } from "@webiny/di";
import { registerNoFolderList } from "./noFolders/NoFolders.js";
import { registerNoFolderToDelete } from "./noFolders/NoFolderToDelete.js";

export const registerNoFolders = (container: Container) => {
    registerNoFolderList(container);
    registerNoFolderToDelete(container);
};
