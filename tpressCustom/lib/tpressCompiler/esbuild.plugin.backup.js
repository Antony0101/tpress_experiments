import fs from "fs";
import path from "path";
// Helper: derive a safe namespace from filename (PascalCase)
function toNamespaceName(filePath) {
  const base = path.parse(filePath).name;
  const cleaned = base.replace(/[^A-Za-z0-9_$]/g, "_");
  const safe = /^[A-Za-z_$]/.test(cleaned) ? cleaned : "_" + cleaned;
  return safe.replace(/(^|[_-])([a-z])/g, (_, __, c) => c.toUpperCase());
}

// Helper: naive top-level name extractor (functions/classes/var/let/const)
// Note: doesn't handle destructuring; adjust if needed.
function extractTopLevelNames(code) {
  const names = new Set();
  for (const m of code.matchAll(
    /^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm
  ))
    names.add(m[1]);
  for (const m of code.matchAll(
    /^\s*(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/gm
  ))
    names.add(m[1]);
  for (const m of code.matchAll(
    /^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm
  ))
    names.add(m[1]);
  return Array.from(names);
}

// Custom plugin example for .tpress files
const tpressPlugin = {
  name: "tpress",
  setup(build) {
    build.onResolve({ filter: /\.tpress$/ }, (args) => ({
      path: path.resolve(args.resolveDir, args.path),
      namespace: "tpress",
      sideEffects: true,
    }));

    build.onLoad({ filter: /\.tpress$/, namespace: "tpress" }, async (args) => {
      const contents = await fs.promises.readFile(args.path, "utf8");

      // Split by delimiter
      const parts = contents.split(/^-{10,}$/m);
      const serverCodePart1 = parts[0]?.trim() || "";
      const clientCode = parts[1]?.trim() || "";
      const serverCodePart2 = parts[2]?.trim() || "";
      // finding imports from .tpress files in server code part 1
      const importRe = /import\s+[^'";]*['"]([^'"\n]+\.tpress)['"];?/g;
      const tpressImports = [];
      let m;
      while ((m = importRe.exec(serverCodePart1))) {
        tpressImports.push(m[1]);
      }
      const importLines = tpressImports.map((p) => `import "${p}";`).join("\n");

      // Inject imports into client code
      // const finalClientCode = importLines + "\n" + clientCode;

      // For dev, return based on build purpose
      const isServer = build.initialOptions.platform === "node";

      const picked = serverCodePart1 + "\n" + serverCodePart2;

      // Prepend typed-html runtime import
      const wrappedServer = `import * as elements from "typed-html";\n${picked}`;

      // console.log(
      //   "TPress Imports found:",
      //   tpressImports,
      //   isServer,
      //   finalClientCode
      // );
      if (isServer) {
        return {
          contents: wrappedServer,
          loader: "jsx",
          resolveDir: path.dirname(args.path),
        };
      }
      // Client: wrap in IIFE and expose top-level names on window.Namespace
      const ns = toNamespaceName(args.path);
      const top = extractTopLevelNames(clientCode);
      const exposeLines = top
        .map((n) => `if (typeof ${n} !== "undefined") ns.${n} = ${n};`)
        .join("\n  ");

      const wrapped = `
      import * as elements from "typed-html";
      ${importLines}
(function (w) {
  const ns = w.${ns} = w.${ns} || {};
  ${clientCode}
  ${exposeLines}
})(typeof window !== "undefined" ? window : globalThis);
`;

      return {
        contents: wrapped,
        loader: "jsx",
        resolveDir: path.dirname(args.path),
      };
    });
  },
};

export default tpressPlugin;
