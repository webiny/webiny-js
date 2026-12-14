# Task 2 report: delete toasts (133)
Status: done. Files: new DeletedMenu.ts + test; DeleteMenu abstractions/presenter (onDeleted(menu: DeletedMenu)); MenuList abstractions/presenter (requestDelete(menuId, onDeleted?)); MenuRowActions.tsx (toast); MenuEditorPresenter onDeleted (notifier.success before onMenuDeleted); tests for each.
Also fixed MenuListView.test.tsx blocked-dialog test that still expected status lines removed in Task 1 (answer 135).
Tests (yarn test:ddb, one at a time, all exit 0, no Unhandled Errors): DeletedMenu.test 2, DeleteMenuPresenter.test 18, MenuListPresenter.test 95, MenuListView.test 50, MenuEditorPresenter.copies.test 40.
Build exit 0; format:fix, lint:fix run.
