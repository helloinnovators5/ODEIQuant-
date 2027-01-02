// biome-ignore-all lint/style/useTemplate: HTML output templates are intentionally composed from escaped source fragments.
// biome-ignore-all lint/suspicious/noAssignInExpressions: parser match assignments keep the line-oriented Markdown parser compact.
// biome-ignore-all lint/suspicious/noConsole: build summary is intentionally emitted to CI logs.
import { cp, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";

const source = resolve("docs"),
  destination = resolve("dist/docs"),
  vercelStatic = resolve(".vercel/output/static"),
  vitePublic = resolve(".output/public");
if (!(await stat(source).catch(() => null))?.isDirectory()) throw new Error("docs/ source directory missing");

const externalSourceMirrors = [
  { canonical: resolve("README.md"), mirror: resolve(source, "external/ROOT_README.md") },
  { canonical: resolve("CONTRIBUTING.md"), mirror: resolve(source, "external/CONTRIBUTING.md") },
  { canonical: resolve("SECURITY.md"), mirror: resolve(source, "external/SECURITY.md") },
  {
    canonical: resolve("integrations/wordpress/odei-quant/readme.txt"),
    mirror: resolve(source, "external/WORDPRESS_PLUGIN_README.md"),
  },
];
const externalSourceOrigins = new Map(
  externalSourceMirrors.map(({ mirror, canonical }) => [mirror, canonical]),
);
for (const { canonical, mirror } of externalSourceMirrors) {
  const [canonicalContent, mirrorContent] = await Promise.all([
    readFile(canonical, "utf8"),
    readFile(mirror, "utf8"),
  ]);
  if (canonicalContent !== mirrorContent) {
    throw new Error(
      "Documentation mirror is stale: " +
        relative(resolve(), mirror) +
        " must exactly match " +
        relative(resolve(), canonical),
    );
  }
}
await mkdir(resolve("dist"), { recursive: true });
await cp(source, destination, { recursive: true, force: true });

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

function documentLink(href, file) {
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(href)) return href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return "#";
  const match = href.match(/^([^?#]*)([?#].*)?$/);
  if (!match || !/\.(md|mdx|ya?ml)$/i.test(match[1])) return href;
  const origin = externalSourceOrigins.get(file) ?? file;
  const target = resolve(dirname(origin), match[1]);
  const sourceRelative = relative(source, target);
  if (sourceRelative.startsWith("..")) {
    const repositoryRelative = relative(resolve(), target);
    if (repositoryRelative.startsWith("..")) return "#";
    return (
      "https://github.com/helloinnovators5/ODEIQuant-/blob/main/" +
      repositoryRelative.split(sep).join("/") +
      (match[2] ?? "")
    );
  }
  const targetHtml = resolve(destination, sourceRelative.replace(/\.(md|mdx|ya?ml)$/i, ".html"));
  const currentHtml = resolve(destination, relative(source, file).replace(/\.(md|mdx|ya?ml)$/i, ".html"));
  let result = relative(dirname(currentHtml), targetHtml).split(sep).join("/");
  if (!result.startsWith(".")) result = "./" + result;
  return result + (match[2] ?? "");
}

function inline(s, file) {
  return esc(s)
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      (_, label, href) =>
        '<a href="' + esc(documentLink(href.replace(/&amp;/g, "&"), file)) + '">' + label + "</a>",
    )
    .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function markdown(src, file) {
  const lines = src.replace(/\r/g, "").split("\n"),
    out = [];
  let code = [],
    inCode = false,
    list = "";
  const close = () => {
    if (list) {
      out.push("</" + list + ">");
      list = "";
    }
  };
  const cells = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.startsWith(String.fromCharCode(96).repeat(3))) {
      if (inCode) {
        out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
        code = [];
        inCode = false;
      } else {
        close();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(line);
      continue;
    }
    const separator = lines[index + 1] ?? "";
    if (line.includes("|") && separator.includes("-") && /^\s*\|?[\s:|-]+\|[\s:|-]*\|?\s*$/.test(separator)) {
      close();
      const headers = cells(line);
      const rows = [];
      index += 2;
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
        rows.push(cells(lines[index]));
        index += 1;
      }
      index -= 1;
      const renderRow = (values, tag) =>
        "<tr>" +
        headers
          .map((_, column) => "<" + tag + ">" + inline(values[column] ?? "", file) + "</" + tag + ">")
          .join("") +
        "</tr>";
      out.push(
        "<table><thead>" +
          renderRow(headers, "th") +
          "</thead><tbody>" +
          rows.map((row) => renderRow(row, "td")).join("") +
          "</tbody></table>",
      );
      continue;
    }
    let m;
    if ((m = line.match(/^(#{1,6})\s+(.+)/))) {
      close();
      const n = m[1].length;
      out.push("<h" + n + ">" + inline(m[2], file) + "</h" + n + ">");
    } else if (/^\s*[-*+]\s+/.test(line)) {
      if (list !== "ul") {
        close();
        list = "ul";
        out.push("<ul>");
      }
      out.push("<li>" + inline(line.replace(/^\s*[-*+]\s+/, ""), file) + "</li>");
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      if (list !== "ol") {
        close();
        list = "ol";
        out.push("<ol>");
      }
      out.push("<li>" + inline(line.replace(/^\s*\d+[.)]\s+/, ""), file) + "</li>");
    } else if (/^\s*>\s?/.test(line)) {
      close();
      out.push("<blockquote>" + inline(line.replace(/^\s*>\s?/, ""), file) + "</blockquote>");
    } else if (/^\s*---+\s*$/.test(line)) {
      close();
      out.push("<hr>");
    } else if (!line.trim()) close();
    else {
      close();
      out.push("<p>" + inline(line, file) + "</p>");
    }
  }
  close();
  if (inCode) out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
  return out.join("\n");
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }),
    files = [];
  for (const e of entries) {
    const full = resolve(dir, e.name);
    if (e.isDirectory()) files.push(...(await walk(full)));
    else if (/\.(md|ya?ml)$/i.test(e.name)) files.push(full);
  }
  return files;
}

const sources = await walk(source);
for (const file of sources) {
  const rel = relative(source, file),
    htmlRel = rel.replace(/\.(md|ya?ml)$/i, ".html"),
    output = resolve(destination, htmlRel),
    depth = relative(dirname(output), destination).split(sep).filter(Boolean).length,
    back = "../".repeat(depth) + "index.html",
    raw = await readFile(file, "utf8"),
    yaml = /\.ya?ml$/i.test(file),
    body = yaml ? "<pre><code>" + esc(raw) + "</code></pre>" : markdown(raw, file),
    title = rel
      .split(sep)
      .pop()
      .replace(/\.(md|ya?ml)$/i, "")
      .replace(/[_-]+/g, " ");
  const page =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="canonical" href="https://odeiquant.vercel.app/docs/' +
    htmlRel.split(sep).map(encodeURIComponent).join("/") +
    '"><title>' +
    esc(title) +
    ' · ODEI Quant</title><style>body{margin:0;background:#f4f7fb;color:#1b2638;font:16px/1.7 system-ui,sans-serif}.bar{position:sticky;top:0;background:#101b31;color:#fff;padding:12px 5%;display:flex;justify-content:space-between}.bar a{color:#c9dcff}.bar button{border:1px solid #536987;border-radius:9px;padding:8px 12px;background:#1c3152;color:#fff}.page{max-width:940px;margin:34px auto;padding:42px 54px;background:#fff;border:1px solid #e0e6ef;border-radius:16px}h1,h2,h3{line-height:1.25;color:#152746}h1{border-bottom:2px solid #dce5f1;padding-bottom:15px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f1f4f8;border:1px solid #dce3ed;border-radius:8px;padding:16px;font:13px/1.55 ui-monospace,monospace}code{background:#edf1f7;padding:2px 4px}blockquote{border-left:4px solid #7192d5;padding:8px 18px;background:#f5f8fc}table{border-collapse:collapse;width:100%;display:block;overflow-x:auto}th,td{border:1px solid #d5deea;padding:7px 10px;text-align:left;vertical-align:top}th{background:#edf2f8}tr:nth-child(even){background:#f8fafc}.meta,.end{color:#687991;font-size:12px}@media(max-width:650px){.page{margin:12px;padding:24px 18px}.bar{padding:10px 14px}}@media print{body{background:#fff}.bar{display:none}.page{max-width:none;margin:0;padding:0;border:0;border-radius:0}@page{margin:18mm}}</style></head><body><header class="bar"><a href="' +
    back +
    '">← ODEI Quant Documentation Library</a><button onclick="window.print()">🖨 Print</button></header><main class="page"><h1>' +
    esc(title) +
    '</h1><p class="meta">Source: ' +
    esc(
      (externalSourceOrigins.has(file) ? relative(resolve(), externalSourceOrigins.get(file)) : "docs/" + rel)
        .split(sep)
        .join("/"),
    ) +
    " · HTML edition</p>" +
    body +
    '<p class="end">ODEI Quant · Documentation Library</p></main></body></html>';
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, page, "utf8");
}
for (const name of ["index.html", "library-manifest.json"])
  if (!(await stat(resolve(destination, name)).catch(() => null))?.isFile())
    throw new Error("Missing dist/docs/" + name);
const manifest = JSON.parse(await readFile(resolve(destination, "library-manifest.json"), "utf8"));
if (!Array.isArray(manifest.documents) || manifest.documentCount !== manifest.documents.length) {
  throw new Error("Documentation manifest count does not match its document entries.");
}
const sourcePaths = new Set(sources.map((file) => relative(source, file).split(sep).join("/")));
const manifestPaths = new Set(manifest.documents.map((entry) => entry.path.replace(/^docs\//, "")));
const htmlPaths = new Set(manifest.documents.map((entry) => entry.htmlPath));
if (
  manifest.documents.some((entry) => !entry.path.startsWith("docs/")) ||
  manifestPaths.size !== manifest.documents.length ||
  htmlPaths.size !== manifest.documents.length ||
  sourcePaths.size !== manifestPaths.size ||
  [...sourcePaths].some((path) => !manifestPaths.has(path)) ||
  [...manifestPaths].some((path) => !sourcePaths.has(path))
) {
  throw new Error("Documentation source tree and library manifest must have exact one-to-one coverage.");
}
for (const entry of manifest.documents) {
  const sourcePath = entry.path.replace(/^docs\//, "");
  const expectedHtml = sourcePath.replace(/\.(md|ya?ml)$/i, ".html");
  if (entry.htmlPath !== expectedHtml) {
    throw new Error("Unexpected HTML destination for " + entry.path + ".");
  }
  const output = resolve(destination, entry.htmlPath);
  const outputRelative = relative(destination, output);
  if (outputRelative.startsWith("..") || !(await stat(output).catch(() => null))?.isFile()) {
    throw new Error("Missing or unsafe generated HTML page for " + entry.path + ".");
  }
}
console.log("Generated and verified " + manifest.documents.length + " standalone HTML document pages.");
await cp(destination, resolve(vercelStatic, "docs"), { recursive: true, force: true });
await mkdir(resolve(vitePublic, "docs"), { recursive: true });
await cp(destination, resolve(vitePublic, "docs"), { recursive: true, force: true });

const publicKnowledgeDocuments = manifest.documents.filter(
  (entry) => entry.category === "Public Documentation" || entry.visibility === "public",
);
if (publicKnowledgeDocuments.length === 0) {
  throw new Error("Knowledge Base requires at least one explicitly public-classified document.");
}
const plainText = (value) =>
  value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/[`*_>#|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const publicIndex = {
  version: 1,
  source: "Build-generated public documentation index",
  documents: await Promise.all(
    publicKnowledgeDocuments.map(async (entry) => {
      const sourcePath = resolve(entry.path);
      if (!sourcePath.startsWith(source + sep)) {
        throw new Error("Unsafe public knowledge source path: " + entry.path);
      }
      return {
        id: entry.path,
        title: entry.title,
        category: entry.category,
        path: entry.path,
        htmlPath: "/docs/" + entry.htmlPath,
        content: plainText(await readFile(sourcePath, "utf8")),
      };
    }),
  ),
};
const knowledgeDirectory = resolve("dist/knowledge-base");
await mkdir(knowledgeDirectory, { recursive: true });
await writeFile(resolve(knowledgeDirectory, "public-index.json"), JSON.stringify(publicIndex), "utf8");
const vercelKnowledgeDirectory = resolve(vercelStatic, "knowledge-base");
const viteKnowledgeDirectory = resolve(vitePublic, "knowledge-base");
await Promise.all([
  mkdir(vercelKnowledgeDirectory, { recursive: true }),
  mkdir(viteKnowledgeDirectory, { recursive: true }),
]);
await Promise.all([
  writeFile(resolve(vercelKnowledgeDirectory, "public-index.json"), JSON.stringify(publicIndex), "utf8"),
  writeFile(resolve(viteKnowledgeDirectory, "public-index.json"), JSON.stringify(publicIndex), "utf8"),
]);
console.log(
  "Generated public knowledge index with " +
    publicIndex.documents.length +
    " explicitly public-classified source documents.",
);
