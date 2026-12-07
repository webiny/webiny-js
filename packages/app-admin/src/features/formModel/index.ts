// Feature
export { FormModelFeature } from "./feature.js";

// Renderer registry augmentations
import "./renderers.js";

// Abstractions (types + DI tokens)
export {
    FormModelFactory,
    RuleEvaluator,
    FieldType,
    FieldValueFormatter,
    FieldBuilderRegistry
} from "./abstractions.js";
export type {
    FormModel,
    IFieldRendererRegistry,
    FieldRendererName,
    FieldRendererSettings,
    IFormModelFactory,
    IFormModelConfig,
    ILayoutBuilder,
    ILayoutNodeBuilder,
    IRowBuilder,
    ISeparatorBuilder,
    ITabBuilder,
    ITabsBuilder,
    IElementBuilder,
    IObjectBuilder,
    IFieldBuilder,
    IOptionsFieldBuilder,
    IObjectFieldBuilder,
    IFieldBuilderRegistry,
    IFormModel,
    IField,
    IObjectField,
    IObjectFieldConfig,
    IListItemField,
    IObjectFieldVM,
    IObjectFieldItemVM,
    ITemplateBuilder,
    ITemplateIcon,
    ITemplateConfig,
    ITemplateVM,
    IObjectFieldTemplates,
    FieldTypeMap,
    ITypedField,
    IFieldConfig,
    IFieldVM,
    IFieldValueFormatter,
    IFieldValidation,
    IFormVM,
    IFormError,
    IValueOption,
    IRowNode,
    IRowNodeHandle,
    IRowNodeVM,
    ISeparatorNode,
    ISeparatorNodeVM,
    IAlertNode,
    IAlertNodeVM,
    ITabsNode,
    ITabDefinition,
    ITabsNodeVM,
    ITabDefinitionVM,
    IElementNode,
    IElementNodeVM,
    IObjectNode,
    ILayoutNodeAccessHandle,
    LayoutNodeHandleMap,
    ITabsHandle,
    ITabHandle,
    LayoutNode,
    LayoutNodeVM,
    LayoutPosition,
    IPositionedLayoutNode,
    ILayoutNodeHandle,
    ILayoutModifier,
    IFormModifier,
    IRule,
    IRuleEvaluator,
    RuleAction,
    BeforeChangeCallback,
    AfterChangeCallback,
    AfterSetValueCallback,
    OnBlurCallback,
    CloneValueCallback,
    IFieldTypeFactory,
    FileValue
} from "./abstractions.js";

// Implementations
export { Field } from "./Field.js";
export { FieldBuilder, createFieldBuilderRegistry } from "./FieldBuilder.js";

// Field type augmentations (side effect imports ensure declare module blocks are included)
import "./fieldTypes/TextFieldType.js";
import "./fieldTypes/NumberFieldType.js";
import "./fieldTypes/BooleanFieldType.js";
import "./fieldTypes/DateTimeFieldType.js";
import "./fieldTypes/FileFieldType.js";
import "./fieldTypes/FileUrlFieldType.js";
import "./fieldTypes/ObjectFieldType.js";

// Field types (DI-registered)
export {
    TextFieldType,
    TextFieldBuilder,
    NumberFieldType,
    NumberFieldBuilder,
    BooleanFieldType,
    BooleanFieldBuilder,
    DateTimeFieldType,
    DateTimeFieldBuilder,
    FileFieldType,
    FileFieldBuilder,
    FileUrlFieldType,
    FileUrlFieldBuilder,
    ObjectFieldType,
    ObjectFieldBuilder
} from "./fieldTypes/index.js";

// Object field
export { ObjectField, isObjectField } from "./ObjectField.js";

// Rule evaluators
export { ConditionRuleEvaluator } from "./ConditionRuleEvaluator.js";

// Renderer factory
export { createFieldRenderer, createObjectFieldRenderer } from "./createFieldRenderer.js";

// Focus helpers
export { hasSubtreeFocusRequest } from "./hasSubtreeFocusRequest.js";

// View
export { FormErrors } from "./FormErrors.js";
export { FormLayoutTree } from "./layoutTree/FormLayoutTree.js";
export { LayoutTreeFeature } from "./layoutTree/feature.js";
export { LayoutTreePresenter } from "./layoutTree/abstractions.js";
export { buildLayoutTree } from "./layoutTree/buildLayoutTree.js";
export { filterLayoutTree } from "./layoutTree/filterLayoutTree.js";
export type { ILayoutTreeNode, LayoutTreeNodeKind } from "./layoutTree/buildLayoutTree.js";
export { PresenterErrors } from "./PresenterErrors.js";
export { FormView, LayoutNodeRenderer, useFormViewRenderers } from "./FormView.js";
export { useFieldRenderers } from "./useFieldRenderers.js";
export { useLayoutRenderers } from "./useLayoutRenderers.js";
export type {
    FieldRenderers,
    FieldRendererComponent,
    LayoutRenderers,
    TabsNodeRendererProps
} from "./FormView.js";
