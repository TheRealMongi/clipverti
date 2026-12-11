// Focused source guard, supplemented by manual review of dynamic/caller-supplied copy.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(app, "src");
const textProps = new Set([
  "alt",
  "title",
  "placeholder",
  "aria-label",
  "aria-description",
  "aria-roledescription",
  "aria-valuetext",
  "aria-placeholder",
  "containerAriaLabel",
  "customAriaLabel",
  "closeButtonAriaLabel",
]);
const findings = [];
let filesChecked = 0;
async function sourceFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await sourceFiles(file)));
    else if (/\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      files.push(file);
  }
  return files;
}
function displayedLiterals(node) {
  if (!node) return [];
  if (ts.isStringLiteralLike(node)) return [node];
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
    return displayedLiterals(node.expression);
  if (ts.isConditionalExpression(node))
    return [
      ...displayedLiterals(node.whenTrue),
      ...displayedLiterals(node.whenFalse),
    ];
  if (
    ts.isBinaryExpression(node) &&
    [
      ts.SyntaxKind.AmpersandAmpersandToken,
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.QuestionQuestionToken,
    ].includes(node.operatorToken.kind)
  )
    return displayedLiterals(node.right);
  if (ts.isTemplateExpression(node))
    return [node.head, ...node.templateSpans.map((span) => span.literal)];
  return [];
}
for (const file of (await sourceFiles(sourceRoot)).sort()) {
  const relative = path.relative(app, file).split(path.sep).join("/");
  if (relative.startsWith("src/lib/i18n/")) continue;
  filesChecked++;
  const contents = await readFile(file, "utf8");
  const source = ts.createSourceFile(
    file,
    contents,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  function record(node, kind, text) {
    if (!/[A-Za-z]/.test(text)) return;
    findings.push({
      file: relative,
      line:
        source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      kind,
      text: text.trim(),
    });
  }
  function visit(node) {
    if (ts.isJsxText(node)) record(node, "JSX text", node.text);
    if (ts.isJsxAttribute(node) && textProps.has(node.name.getText(source))) {
      const value = node.initializer;
      if (value && ts.isStringLiteral(value))
        record(value, "text attribute", value.text);
      if (value && ts.isJsxExpression(value))
        for (const literal of displayedLiterals(value.expression))
          record(literal, "text attribute expression", literal.text);
    }
    if (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent))
      for (const literal of displayedLiterals(node.expression))
        record(literal, "display expression", literal.text);
    if (
      relative.startsWith("src/app/api/") &&
      ts.isPropertyAssignment(node) &&
      ["error", "message"].includes(
        node.name.getText(source).replaceAll('"', ""),
      ) &&
      ts.isStringLiteral(node.initializer)
    )
      record(node.initializer, "API text", node.initializer.text);
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      /\/i18n\/en$/.test(node.moduleSpecifier.text)
    )
      record(
        node.moduleSpecifier,
        "catalog import bypasses facade",
        node.moduleSpecifier.text,
      );
    ts.forEachChild(node, visit);
  }
  visit(source);
}
console.log(
  JSON.stringify(
    {
      passed: findings.length === 0,
      filesChecked,
      findings,
      scope:
        "Application-owned source; excludes tests, catalog, generated output, third-party internals and documentation. Dynamic copy requires callsite review.",
    },
    null,
    2,
  ),
);
if (findings.length) process.exitCode = 1;
