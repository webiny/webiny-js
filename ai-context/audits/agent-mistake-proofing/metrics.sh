#!/usr/bin/env bash
# Prints the audit's baseline numbers as JSON, so two runs can be diffed.
# Run from the repo root: bash ai-context/audits/agent-mistake-proofing/metrics.sh
# Needs ripgrep (rg) and shasum. The push success rate also needs an authenticated gh.

set -eu

EXCLUDE=(--glob '!**/dist/**' --glob '!**/node_modules/**')
SRC=(--glob '**/src/**' --glob '!**/__tests__/**' --glob '!**/*.test.*')

count_matches() {
    rg -c "${EXCLUDE[@]}" "$@" packages 2>/dev/null | awk -F: '{ s += $2 } END { print s + 0 }'
}

count_files() {
    rg -l "${EXCLUDE[@]}" "$@" packages 2>/dev/null | wc -l | tr -d ' '
}

duplicates=$(
    find packages \( -name node_modules -o -name dist \) -prune -o \
        -path '*/src/*' \( -name '*.ts' -o -name '*.tsx' \) -size +600c -print0 \
        | xargs -0 shasum \
        | awk '{ print $1 }' \
        | sort \
        | uniq -c \
        | awk '$1 > 1 { groups++; files += $1 } END { printf "{\"groups\": %d, \"files\": %d}", groups, files }'
)

skips=$(count_matches -e '\b(it|test|describe)\.(skip|todo)\(')
crud_imports=$(count_files --glob '**/api-headless-cms/src/**' -e '~/crud/')
use_snackbar=$(count_files "${SRC[@]}" -e '\buseSnackbar\(')
use_toast=$(count_files "${SRC[@]}" -e '\buseToast\(')
container_resolve=$(count_matches "${SRC[@]}" -e 'container\.resolve\(')
any_types=$(count_matches "${SRC[@]}" --glob '*.{ts,tsx}' -e 'as any\b|: any\b')
ts_expect_error=$(count_matches --glob '*.{ts,tsx}' -e '@ts-expect-error')
test_files_in_tests_dirs=$(rg --files "${EXCLUDE[@]}" --glob '**/__tests__/**/*.test.{ts,tsx}' packages | wc -l | tr -d ' ')
code_style_bytes=$(find ai-context/code-style -name '*.md' ! -iname 'readme.md' -exec cat {} + | wc -c | tr -d ' ')

push_success="null"
if command -v gh >/dev/null 2>&1; then
    push_success=$(gh run list --workflow push.yml -L 50 --json conclusion \
        -q '"\"\([.[] | select(.conclusion == "success")] | length) of \(length)\""' 2>/dev/null || echo null)
fi

cat <<EOF
{
  "commit": "$(git rev-parse --short HEAD)",
  "duplicateSrcFiles": $duplicates,
  "testSkipsAndTodos": $skips,
  "cmsFilesImportingCrud": $crud_imports,
  "useSnackbarFiles": $use_snackbar,
  "useToastFiles": $use_toast,
  "containerResolveCallsInSrc": $container_resolve,
  "anyInSrc": $any_types,
  "tsExpectError": $ts_expect_error,
  "testFilesUnderTestsDirs": $test_files_in_tests_dirs,
  "codeStyleRuleBytes": $code_style_bytes,
  "pushSuccessLast50": $push_success
}
EOF
