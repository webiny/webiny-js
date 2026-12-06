---
name: webiny-admin-website-builder-catalog
description: >
  admin/website-builder — 130 abstractions.
---

# admin/website-builder

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `$addElementReferenceToParent`
**Import:** `import { $addElementReferenceToParent } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$createElement`
**Import:** `import { $createElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$deleteElement`
**Import:** `import { $deleteElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$deselectElement`
**Import:** `import { $deselectElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$getActiveElementId`
**Import:** `import { $getActiveElementId } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$getComponentManifestByElementId`
**Import:** `import { $getComponentManifestByElementId } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$getElementById`
**Import:** `import { $getElementById } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$getElementInputValues`
**Import:** `import { $getElementInputValues } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$getElementsOfType`
**Import:** `import { $getElementsOfType } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$getFirstElementOfType`
**Import:** `import { $getFirstElementOfType } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$highlightElement`
**Import:** `import { $highlightElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$moveElement`
**Import:** `import { $moveElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$previewElementInputs`
**Import:** `import { $previewElementInputs } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`
**Description:** Programmatically update an element's inputs in the preview iframe only (via JSON patch).
Does NOT write to the editor document state.

---

**Name:** `$removeElementReferenceFromParent`
**Import:** `import { $removeElementReferenceFromParent } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$selectElement`
**Import:** `import { $selectElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`

---

**Name:** `$updateElementInputs`
**Import:** `import { $updateElementInputs } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/utils/index.ts`
**Description:** Programmatically update an element's inputs using a callback-based API.
The updater receives a deep object representation of the element's inputs
which can be mutated in place.

---

**Name:** `BreakpointSelector`
**Import:** `import { BreakpointSelector } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/defaultConfig/Content/AddressBar/BreakpointSelector.tsx`

---

**Name:** `CanDragElementParams`
**Kind:** type
**Import:** `import type { CanDragElementParams } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useCanDragElement.ts`

---

**Name:** `CommandHandlers`
**Import:** `import { CommandHandlers } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/commandHandlers/index.tsx`

---

**Name:** `CommandPriority`
**Import:** `import { CommandPriority } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/CommandBus.ts`

---

**Name:** `Commands`
**Import:** `import { Commands } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/index.tsx`

---

**Name:** `ComponentInput`
**Kind:** type
**Import:** `import type { ComponentInput } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`

---

**Name:** `createCommand`
**Import:** `import { createCommand } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/createCommand.ts`

---

**Name:** `createElement`
**Import:** `import { createElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`

---

**Name:** `CreatePageFeature`
**Import:** `import { CreatePageFeature } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/createPage/feature.ts`

---

**Name:** `CreatePageGateway`
**Import:** `import { CreatePageGateway } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/createPage/abstractions.ts`

---

**Name:** `CreatePageUseCase`
**Import:** `import { CreatePageUseCase } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/createPage/abstractions.ts`

---

**Name:** `DeletePageFeature`
**Import:** `import { DeletePageFeature } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/deletePage/feature.ts`

---

**Name:** `DeletePageGateway`
**Import:** `import { DeletePageGateway } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/deletePage/abstractions.ts`

---

**Name:** `DeletePageUseCase`
**Import:** `import { DeletePageUseCase } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/deletePage/abstractions.ts`

---

**Name:** `Divider`
**Import:** `import { Divider } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `DocumentEditor`
**Import:** `import { DocumentEditor } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/DocumentEditor/index.ts`

---

**Name:** `Draggable`
**Import:** `import { Draggable } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/components/Draggable.tsx`

---

**Name:** `DropDown`
**Import:** `import { DropDown } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `DropDownItem`
**Import:** `import { DropDownItem } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `EcommerceIntegration`
**Import:** `import { EcommerceIntegration } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/ecommerce/index.tsx`

---

**Name:** `Editor`
**Import:** `import { Editor } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/editorSdk/Editor.ts`

---

**Name:** `ElementInputRendererProps`
**Kind:** type
**Import:** `import type { ElementInputRendererProps } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/config/ElementInput.tsx`

---

**Name:** `ElementInputRenderers`
**Import:** `import { ElementInputRenderers } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/defaultConfig/ElementInputRenderers.tsx`

---

**Name:** `ElementInputs`
**Import:** `import { ElementInputs } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/defaultConfig/Sidebar/ElementSettings/ElementInputs.tsx`

---

**Name:** `ElementPreview`
**Import:** `import { ElementPreview } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/defaultConfig/Sidebar/ElementPreview.tsx`
**Description:** The header of the element's settings in the sidebar (the Element tab, and the Style tab's
`StyleProperties`): the component's icon and label, and the element actions menu. Decoratable, so
an extension can draw its own header (it applies to both tabs).

---

**Name:** `ElementPreviewProps`
**Kind:** type
**Import:** `import type { ElementPreviewProps } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/defaultConfig/Sidebar/ElementPreview.tsx`

---

**Name:** `fileManagerItemToValue`
**Import:** `import { fileManagerItemToValue } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/shared/fileManagerItemToValue.ts`
**Description:** Build the unified {@link Asset} value from a picked File Manager item.
For images, the per-usage `image` edit is seeded from the asset-level default
(set in File Manager); from here it lives on the element value and is editable
per placement.

---

**Name:** `generateListItemId`
**Import:** `import { generateListItemId } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** A new item id: 12 lowercase letters and digits, as Headless CMS's `generateAlphaNumericLowerCaseId(12)`.

---

**Name:** `getNodeFromSelection`
**Import:** `import { getNodeFromSelection } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `GetPageFeature`
**Import:** `import { GetPageFeature } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/getPage/feature.ts`

---

**Name:** `GetPageGateway`
**Import:** `import { GetPageGateway } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/getPage/abstractions.ts`

---

**Name:** `GetPageUseCase`
**Import:** `import { GetPageUseCase } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/getPage/abstractions.ts`

---

**Name:** `getRadioOptionNodes`
**Import:** `import { getRadioOptionNodes } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** The nodes of one option's inputs, with that option's definitions, at the radio's shared paths.

---

**Name:** `getRadioValueNode`
**Import:** `import { getRadioValueNode } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** The child node that stores the selected option of a radio with option inputs.

---

**Name:** `getSelectedRadioValue`
**Import:** `import { getSelectedRadioValue } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** The selected option of a radio with option inputs: the stored `value` of the radio object, or its default.
Pass the radio's value resolved for the active breakpoint (the renderer's `value`), so a breakpoint
override of the selection is shown.

---

**Name:** `HasPermission`
**Import:** `import { HasPermission } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/presentation/security/HasPermission.tsx`

---

**Name:** `hasRadioOptionInputs`
**Import:** `import { hasRadioOptionInputs } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** Whether the node is a radio whose options carry inputs, i.e. an object node with a `value` child
(see `ComponentManifestToAstConverter`).

---

**Name:** `ICreatePageErrors`
**Kind:** type
**Import:** `import type { ICreatePageErrors } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/createPage/abstractions.ts`
**Description:** The errors creating a page can fail with. An extension whose backend returns its own error code
adds its error class here with a module augmentation (`declare module
"webiny/admin/website-builder/pages" { interface ICreatePageErrors { … } }`).

---

**Name:** `IDeletePageErrors`
**Kind:** type
**Import:** `import type { IDeletePageErrors } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/deletePage/abstractions.ts`
**Description:** The errors deleting a page can fail with. An extension adds its own error class here with a
module augmentation, so `result.error.is(code)` autocompletes the code and narrows `data`.

---

**Name:** `IGetPageErrors`
**Kind:** type
**Import:** `import type { IGetPageErrors } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/getPage/abstractions.ts`
**Description:** The errors getting a page can fail with. An extension whose backend returns its own error code
adds its error class here with a module augmentation (`declare module
"webiny/admin/website-builder/pages" { interface IGetPageErrors { … } }`).

---

**Name:** `IListPagesErrors`
**Kind:** type
**Import:** `import type { IListPagesErrors } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/listPages/abstractions.ts`
**Description:** The errors listing pages can fail with. An extension adds its own error class here with a
module augmentation, so `result.error.is(code)` autocompletes the code and narrows `data`.

---

**Name:** `InputAstNode`
**Kind:** type
**Import:** `import type { InputAstNode } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`

---

**Name:** `InputField`
**Import:** `import { InputField } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/defaultConfig/Sidebar/ElementSettings/InputField.tsx`

---

**Name:** `IPublishPageErrors`
**Kind:** type
**Import:** `import type { IPublishPageErrors } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/publishPage/abstractions.ts`
**Description:** The errors publishing a page can fail with. An extension whose backend returns its own error
code adds its error class here with a module augmentation, so `result.error.is(code)`
autocompletes the code and narrows `data`:

```ts
declare module "webiny/admin/website-builder/pages" {
  interface IPublishPageErrors {
    publishValidation: PublishValidationFailedError;
  }
}
```

---

**Name:** `isListItemId`
**Import:** `import { isListItemId } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** Whether a stored item id is usable: a non-empty string.

---

**Name:** `IUpdatePageErrors`
**Kind:** type
**Import:** `import type { IUpdatePageErrors } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/updatePage/abstractions.ts`
**Description:** The errors updating a page can fail with. An extension whose backend returns its own error code
adds its error class here with a module augmentation (`declare module
"webiny/admin/website-builder/pages" { interface IUpdatePageErrors { … } }`).

---

**Name:** `Klass`
**Kind:** type
**Import:** `import type { Klass } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `LexicalEditor`
**Import:** `import { LexicalEditor } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/app-website-builder/inputRenderers/LexicalInput/LexicalEditor.tsx`

---

**Name:** `LexicalEditorConfig`
**Import:** `import { LexicalEditorConfig } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/app-website-builder/inputRenderers/LexicalInput/LexicalEditorConfig.tsx`

---

**Name:** `LexicalEditorProps`
**Kind:** type
**Import:** `import type { LexicalEditorProps } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/app-website-builder/inputRenderers/LexicalInput/LexicalEditor.tsx`

---

**Name:** `LexicalHtmlRenderer`
**Import:** `import { LexicalHtmlRenderer } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `LexicalNode`
**Kind:** type
**Import:** `import type { LexicalNode } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `LIST_ITEM_ID`
**Import:** `import { LIST_ITEM_ID } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** The hidden field that gives every item of an object list input (`createObjectInput({ list: true })`)
a stable id, as Headless CMS's object lists do (`_id`, `ObjectFieldMapper`). An item keeps its id
when the list is reordered or another item is removed, so anything keyed by the item (translations,
React keys) follows it; binding paths stay index-based (`items/0/label`, `items/0/_id`).

---

**Name:** `ListPagesFeature`
**Import:** `import { ListPagesFeature } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/listPages/feature.ts`

---

**Name:** `ListPagesGateway`
**Import:** `import { ListPagesGateway } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/listPages/abstractions.ts`

---

**Name:** `ListPagesUseCase`
**Import:** `import { ListPagesUseCase } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/listPages/abstractions.ts`

---

**Name:** `Page`
**Import:** `import { Page } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/Page.ts`

---

**Name:** `PageActionCancelledError`
**Import:** `import { PageActionCancelledError } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/errors.ts`
**Description:** Admin-only: the user dismissed a confirmation that guards the action (for example the workflows
warning about an active review), so nothing was changed. Callers stop quietly on it.

---

**Name:** `PageEditorConfig`
**Import:** `import { PageEditorConfig } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/presentation/pages/PageEditor/PageEditorConfig.tsx`

---

**Name:** `PageGatewayDto`
**Kind:** type
**Import:** `import type { PageGatewayDto } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/getPage/PageGatewayDto.ts`

---

**Name:** `PageGlobalComponentsPresenter`
**Import:** `import { PageGlobalComponentsPresenter } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/presentation/pages/PageEditor/GlobalComponents/abstractions.ts`

---

**Name:** `PageGqlDto`
**Kind:** type
**Import:** `import type { PageGqlDto } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/createPage/PageGqlDto.ts`

---

**Name:** `PageListConfig`
**Import:** `import { PageListConfig } from "webiny/admin/website-builder/page/list"`
**Source:** `@webiny/app-website-builder/index.ts`

---

**Name:** `PageNotAuthorizedError`
**Import:** `import { PageNotAuthorizedError } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/errors.ts`

---

**Name:** `PageNotFoundError`
**Import:** `import { PageNotFoundError } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/errors.ts`

---

**Name:** `PageNotFoundTrashedError`
**Import:** `import { PageNotFoundTrashedError } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/errors.ts`

---

**Name:** `pagePathFromTitle`
**Import:** `import { pagePathFromTitle } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/index.ts`

---

**Name:** `PagePersistenceError`
**Import:** `import { PagePersistenceError } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/errors.ts`

---

**Name:** `PageSettingsGroup`
**Import:** `import { PageSettingsGroup } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/presentation/pages/PageEditor/PageSettings/index.ts`

---

**Name:** `PageSettingsGroupModifier`
**Import:** `import { PageSettingsGroupModifier } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/presentation/pages/PageEditor/PageSettings/index.ts`

---

**Name:** `PageTranslationError`
**Import:** `import { PageTranslationError } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/errors.ts`

---

**Name:** `PageType`
**Import:** `import { PageType } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/presentation/pages/CreatePage/abstractions.ts`

---

**Name:** `PageTypeProvider`
**Import:** `import { PageTypeProvider } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/presentation/pages/CreatePage/abstractions.ts`

---

**Name:** `PageValidationError`
**Import:** `import { PageValidationError } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/domain/Page/errors.ts`

---

**Name:** `PreviewUrlModifier`
**Import:** `import { PreviewUrlModifier } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/features/previewUrl/abstractions.ts`

---

**Name:** `PublishPageFeature`
**Import:** `import { PublishPageFeature } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/publishPage/feature.ts`

---

**Name:** `PublishPageUseCase`
**Import:** `import { PublishPageUseCase } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/publishPage/abstractions.ts`

---

**Name:** `RadioInput`
**Kind:** type
**Import:** `import type { RadioInput } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`

---

**Name:** `RadioOption`
**Kind:** type
**Import:** `import type { RadioOption } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** A radio option. `image` is a URL or a data URI, for renderers that draw options as pictures.
`inputs` are shown while the option is selected. When any option has `inputs`, the radio is
stored as an object: `<radio>/value` holds the selected option, and the options' inputs are its
other children, merged by name (see `ComponentManifestToAstConverter`).

---

**Name:** `RedirectListConfig`
**Import:** `import { RedirectListConfig } from "webiny/admin/website-builder/redirect/list"`
**Source:** `@webiny/app-website-builder/index.ts`

---

**Name:** `Routes`
**Import:** `import { Routes } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/routes.ts`

---

**Name:** `ScopedLexicalEditorProps`
**Kind:** type
**Import:** `import type { ScopedLexicalEditorProps } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/app-website-builder/inputRenderers/LexicalInput/LexicalEditor.tsx`

---

**Name:** `SharedPageInfrastructureFeature`
**Import:** `import { SharedPageInfrastructureFeature } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/shared/feature.ts`

---

**Name:** `ThemeProvider`
**Import:** `import { ThemeProvider } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/app-website-builder/BaseEditor/components/ThemeProvider.tsx`

---

**Name:** `ThemeProvider`
**Import:** `import { ThemeProvider } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/components/ThemeProvider.tsx`

---

**Name:** `UpdatePageGateway`
**Import:** `import { UpdatePageGateway } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/updatePage/abstractions.ts`

---

**Name:** `UpdatePageUseCase`
**Import:** `import { UpdatePageUseCase } from "webiny/admin/website-builder/pages"`
**Source:** `@webiny/app-website-builder/features/pages/updatePage/abstractions.ts`

---

**Name:** `useActiveElement`
**Import:** `import { useActiveElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useActiveElement.ts`

---

**Name:** `useBreakpoint`
**Import:** `import { useBreakpoint } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useBreakpoint.tsx`

---

**Name:** `useCanDragElement`
**Import:** `import { useCanDragElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useCanDragElement.ts`
**Description:** Whether an element on the canvas can be picked up and dragged (the canvas's element overlays
only; the Navigator tree still reads the manifest's `canDrag`, and a `MoveElement` command
handler can refuse a move from anywhere). By default, the component manifest's `canDrag` decides. Decoratable, so an extension can stop the drag of an element it
doesn't own (for example, a page's first box), which a manifest can't express:

```tsx
const LockedDrag = useCanDragElement.createDecorator(original => params => {
  const canDrag = original(params);
  const locked = useIsLocked(params.elementId);
  return canDrag && !locked;
});
```

---

**Name:** `useComponent`
**Import:** `import { useComponent } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useComponent.ts`

---

**Name:** `useCreateElement`
**Import:** `import { useCreateElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useCreateElement.ts`

---

**Name:** `useCurrentElement`
**Import:** `import { useCurrentElement } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useCurrentSelection`
**Import:** `import { useCurrentSelection } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useDeleteElement`
**Import:** `import { useDeleteElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useDeleteElement.ts`

---

**Name:** `useDeriveValueFromSelection`
**Import:** `import { useDeriveValueFromSelection } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useDocumentEditor`
**Import:** `import { useDocumentEditor } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/DocumentEditor/index.ts`

---

**Name:** `useElementComponentManifest`
**Import:** `import { useElementComponentManifest } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/defaultConfig/Content/Preview/useElementComponentManifest.ts`

---

**Name:** `useElementInputs`
**Import:** `import { useElementInputs } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useElementInputs.ts`
**Description:** Returns the resolved input values for the given element, plus an updater callback.

---

**Name:** `useElementOverlay`
**Import:** `import { useElementOverlay } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useElementOverlay.ts`

---

**Name:** `useFontColorPicker`
**Import:** `import { useFontColorPicker } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useHighlightedElement`
**Import:** `import { useHighlightedElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useHighlightedElement.ts`

---

**Name:** `useIsMounted`
**Import:** `import { useIsMounted } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useLexicalEditorConfig`
**Import:** `import { useLexicalEditorConfig } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `usePageEditorConfig`
**Import:** `import { usePageEditorConfig } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/presentation/pages/PageEditor/usePageEditorConfig.ts`

---

**Name:** `usePermissions`
**Import:** `import { usePermissions } from "webiny/admin/website-builder"`
**Source:** `@webiny/app-website-builder/presentation/security/usePermissions.ts`

---

**Name:** `useRichTextEditor`
**Import:** `import { useRichTextEditor } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useSelectFromDocument`
**Import:** `import { useSelectFromDocument } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useSelectFromDocument.ts`
**Description:** Subscribe to part of the document state.

---

**Name:** `useSelectFromEditor`
**Import:** `import { useSelectFromEditor } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useSelectFromEditor.ts`
**Description:** Subscribe to part of the document state.

---

**Name:** `useTextAlignmentAction`
**Import:** `import { useTextAlignmentAction } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useTypographyAction`
**Import:** `import { useTypographyAction } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/lexical-editor/exports/admin/ui/lexical.ts`

---

**Name:** `useUpdateElement`
**Import:** `import { useUpdateElement } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/app-website-builder/BaseEditor/hooks/useUpdateElement.ts`

---

**Name:** `WebsiteBuilderTheme`
**Kind:** type
**Import:** `import type { WebsiteBuilderTheme } from "webiny/admin/website-builder/lexical"`
**Source:** `@webiny/website-builder-sdk/index.ts`

---

**Name:** `withRadioValue`
**Import:** `import { withRadioValue } from "webiny/admin/website-builder/page/editor"`
**Source:** `@webiny/website-builder-sdk/index.ts`
**Description:** The radio object's next value with another option selected; the option inputs keep their values.

---
