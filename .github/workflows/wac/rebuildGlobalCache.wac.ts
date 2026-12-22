import { createJob } from "./jobs/index.js";
import { NODE_VERSION, V5_NODE_VERSION } from "./utils/index.js";
import {
    createGlobalBuildCacheSteps,
    createInstallBuildSteps,
    createYarnCacheSteps
} from "./steps/index.js";

const createRebuildGlobalCacheWorkflow = (branchName: string, nodeVersion = NODE_VERSION) => ({
    name: `Rebuild Global Cache ("${branchName}" branch)`,
    on: {
        workflow_dispatch: {},
        schedule: [{ cron: "0 4 * * *" }]
    },
    jobs: {
        constants: createJob({
            nodeVersion,
            name: "Create constants",
            outputs: {
                "global-cache-key": "${{ steps.global-cache-key.outputs.global-cache-key }}"
            },
            checkout: false,
            steps: [
                {
                    name: "Create global cache key",
                    id: "global-cache-key",
                    run: `echo "global-cache-key=${branchName}-\${{ runner.os }}-$(/bin/date -u "+%m%d")-\${{ vars.RANDOM_CACHE_KEY_SUFFIX }}" >> $GITHUB_OUTPUT`
                }
            ]
        }),
        cacheDependenciesPackages: createJob({
            nodeVersion,
            name: `Cache dependencies and packages`,
            needs: "constants",
            checkout: { path: branchName, ref: branchName },
            steps: [
                ...createYarnCacheSteps({ workingDirectory: branchName }),
                ...createGlobalBuildCacheSteps({ workingDirectory: branchName }),
                ...createInstallBuildSteps({ workingDirectory: branchName }),
                ...(branchName === "next"
                    ? [
                          {
                              name: "Upload build cache artifact",
                              uses: "actions/upload-artifact@v6",
                              with: {
                                  name: "build-cache",
                                  "retention-days": 1,
                                  "include-hidden-files": true,
                                  path: `${branchName}/.webiny/cached-packages`
                              }
                          },
                          {
                              name: "Upload yarn cache artifact",
                              uses: "actions/upload-artifact@v6",
                              with: {
                                  name: "yarn-cache",
                                  "retention-days": 1,
                                  "include-hidden-files": true,
                                  path: `${branchName}/.yarn/cache`
                              }
                          },
                          {
                              name: "Upload packages artifact",
                              uses: "actions/upload-artifact@v6",
                              with: {
                                  name: "packages",
                                  "retention-days": 1,
                                  "include-hidden-files": true,
                                  path: `${branchName}/packages`
                              }
                          }
                      ]
                    : [])
            ]
        })
    }
});

export const rebuildGlobalCacheDev = createRebuildGlobalCacheWorkflow("dev");
export const rebuildGlobalCacheNext = createRebuildGlobalCacheWorkflow("next");
export const rebuildGlobalCacheV5 = createRebuildGlobalCacheWorkflow("v5-dev", V5_NODE_VERSION);
