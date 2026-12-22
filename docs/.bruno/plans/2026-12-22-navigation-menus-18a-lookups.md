# Navigation menus plan 18a: read by key instead of list + filter

Read `2026-12-22-navigation-menus-18-overview.md` first: its Global Constraints apply. Spec section 3.

### Task 1: Menu list reads settings, groups and published ids by key

**Files:**
- Modify: `src/api/features/ListMenus/ListMenusUseCase.ts:50,63`, `src/api/features/ListMenus/ListMenusRepository.ts:62-85`
- Modify: `src/api/features/MenuSettingsRecords/{abstractions,MenuSettingsRecordRepository}.ts`, `src/api/features/MenuGroups/{abstractions,MenuGroupRepository}.ts`
- Test: `__tests__/useCases/getListMenus.test.ts`

**Interfaces:**
- Produces: `MenuSettingsRecordRepository` without `listByMenuIds`, `MenuGroupRepository` without `listByGroupIds`. Their `getMany(ids)` replaces them.

- [ ] **Step 1: Write the failing test** in `getListMenus.test.ts`. Replace the assertions that call `listByMenuIds` / `listByGroupIds` with `getMany`, and add:

```ts
it("reads settings, groups and published revisions by id", async () => {
    // Two menus, "main" published. Spy on ListEntriesRepository.execute.
    const listed = await container.resolve(ListMenusUseCase).execute({ limit: 10 });

    expect(listed.value!.items.map(item => item.publishedRevisionId !== null).sort()).toEqual([false, true]);
    expect(listEntries).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/useCases/getListMenus.test.ts`. Expected: FAIL, 4 list calls instead of 1.
- [ ] **Step 3: Implement.** `ListMenusUseCase` calls `settingsRecords.getMany` and `groups.getMany`. `ListMenusRepository` injects `GetPublishedEntriesByIdsRepository` for the published ids and skips entries with `wbyDeleted`, as `ListPublishedMenusRepository` does. Delete the two `listBy…Ids` methods and their pass-throughs in test decorators (`rg "listByMenuIds|listByGroupIds" packages`).
- [ ] **Step 4: Run** the same file, then each test file whose decorator changed. Expected: PASS on `ddb`, `os`, `sql`.
- [ ] **Step 5: Commit** `perf(navigation-menus): menu list reads its records by id`

### Task 2: Task status is read by id

**Files:**
- Modify: `src/api/features/BuildTaskStatus/BuildTaskStatus.ts:24-46`
- Test: `__tests__/build/buildTaskStatus.test.ts`

**Interfaces:**
- Produces: `BuildTaskStatus.listActive(taskIds: string[]): Promise<Result<Set<string>, Error>>`, unchanged signature.

- [ ] **Step 1: Write the failing tests** for `listActive`, replacing the two existing ones built on `ListTasksUseCase`:
  - `"returns pending and running tasks, reading each by id"`: ids `["a","b","c","gone"]` with statuses pending, running, success, not found → `new Set(["a","b"])`; `GetTaskUseCase.execute` called 4 times.
  - `"fails when a task cannot be read"`: any error other than `BackgroundTasks/Task/NotFoundError` → `isFail()`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/buildTaskStatus.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with `GetTaskUseCase` under `forEachWithConcurrency` (concurrency 5). Remove `ListTasksUseCase` from the dependencies.
- [ ] **Step 4: Run** the file and `__tests__/useCases/listMenuSummaries.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `perf(navigation-menus): read build task status by id`
