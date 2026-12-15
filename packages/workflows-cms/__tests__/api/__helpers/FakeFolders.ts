import type { Container } from "@webiny/di";
import { registerFakeGetFolderRepository } from "./fakeFolders/FakeGetFolderRepository.js";
import { registerFakeGetAncestors } from "./fakeFolders/FakeGetAncestors.js";

export type { TestFolderParams } from "./fakeFolders/testFolders.js";
export { addTestFolder, failingFolderReads, testFolders } from "./fakeFolders/testFolders.js";

export const registerFakeFolders = (container: Container) => {
    registerFakeGetFolderRepository(container);
    registerFakeGetAncestors(container);
};
