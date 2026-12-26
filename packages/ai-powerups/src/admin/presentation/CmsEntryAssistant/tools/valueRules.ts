/**
 * How to write values. The one-shot entry generator gives its model the same rules in
 * `api/features/CmsGenerateEntryContent/buildPrompt.ts`; these are the ones that hold for editing a
 * form as well. A change to one likely belongs in the other.
 */
export const VALUE_RULES = `Values by field type:
- text, number, boolean, datetime, and fields with "one of": the plain value.
- A list field ("text, list" and the like): an array of those values.
- lexical (rich text): { "tool": "textToLexical", "params": { "text": "<html>" } }. Write semantic HTML: <h2>, <p>, <ul>, <strong> and so on.
- file: an envelope from the value tools below with the id of a real file. Never invent an id; leave the field alone when nothing fits.
- ref (a reference): { "id": "<id>", "modelId": "<model id>" }, where "id" is the "id" queryEntries returns for an entry that exists (not its "entryId").
- object: an object of its fields' values, or set its fields one by one by path.
- A list of objects or templates is changed item by item with addEntryListItem, moveEntryListItem and removeEntryListItem, and its items' fields by path.`;
