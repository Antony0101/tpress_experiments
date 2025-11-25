// preprocessor will take entry .tpress file content and split it into server and client parts
// then it will inject necessary imports and wrap the code accordingly
// it uses acorn to parse the code and find top-level names for client exposure
import path from "path";
import { parse } from "acorn";
import tpressConfig from "../../tpress.config.js";
import { createHash } from "crypto";
import fs from "fs";

// Utility to extract top-level names from JS code
function extractTopLevelNames(ast) {
  //   const ast = parse(code, { ecmaVersion: "latest", sourceType: "module" });
  const names = new Set();

  for (const node of ast.body) {
    if (node.type === "FunctionDeclaration" && node.id) {
      names.add(node.id.name);
    } else if (node.type === "VariableDeclaration") {
      for (const decl of node.declarations) {
        if (decl.id.type === "Identifier") {
          names.add(decl.id.name);
        }
      }
    } else if (node.type === "ClassDeclaration" && node.id) {
      names.add(node.id.name);
    }
  }

  return Array.from(names);
}

function extractImports(ast) {
  // const ast = parse(code, { ecmaVersion: "latest", sourceType: "module" });
  const imports = [];

  for (const node of ast.body) {
    if (node.type === "ImportDeclaration") {
      imports.push({ source: node.source.value, node });
    }
  }

  return imports;
}

function processClientCode(clientCode, importLines, componentName) {
  const clientAst = parse(clientCode, {
    ecmaVersion: "latest",
    sourceType: "module",
  });
  const topLevelNames = extractTopLevelNames(clientAst);
  const imports = extractImports(clientAst);
  // remove imports from client code and add them to clientimports section with same import statements
  const clientImport = imports.map((imp) => `import "${imp}";`).join("\n");
  //   const importLinesStr = importLines
  //     .map((imp) => `import "${imp}";`)
  //     .join("\n");
  const exposureLines = topLevelNames
    .map((name) => `window.${name} = ${name};`)
    .join("\n");

  let formattedClientCode = `${importLines}\n${clientCode}\n${exposureLines}`;

  formattedClientCode = `// Client part\nimport * as elements from "typed-html";\n${formattedClientCode}`;

  return formattedClientCode;
}

export async function preprocessTpressFile(content, filePath) {
  // create tpress id by hashing the file path
  const tpressId = createHash("sha256").update(filePath).digest("hex");
  // Split by delimiter
  const parts = content.split(/^-{10,}$/m);
  const serverCodePart1 = parts[0]?.trim() || "";
  const clientCode = parts[1]?.trim() || "";
  const serverCodePart2 = parts[2]?.trim() || "";
  // finding imports from .tpress files in server code part 1
  const serverImports = extractImports(
    parse(serverCodePart1, { ecmaVersion: "latest", sourceType: "module" })
  );
  const tpressImports = serverImports.filter((imp) =>
    imp.source.endsWith(".tpress")
  );
  const importLines = tpressImports.map((p) => `import "${p}";`).join("\n");
  const processedClientCode = processClientCode(clientCode, importLines);
  let serverCode = serverCodePart1 + "\n" + serverCodePart2;

  // update server code to import typed-html runtime
  serverCode = `import * as elements from "typed-html";\n${serverCode}`;

  await fs.promises.writeFile(
    path.join(tpressConfig.tempDir, "client", tpressId + ".client.js"),
    processedClientCode,
    "utf8"
  );

  await fs.promises.writeFile(
    path.join(tpressConfig.tempDir, "server", tpressId + ".server.js"),
    serverCode,
    "utf8"
  );

  await Promise.all(
    tpressImports.map(async (importPath) => {
      const resolvedPath = path.join(importPath);
      const importContent = await fs.promises.readFile(resolvedPath, "utf8");
      return preprocessTpressFile(importContent, resolvedPath);
    })
  );
}

export async function main() {
  const tempDir = tpressConfig.tempDir;
  // if the directory exists, clear it and recreate
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  await fs.promises.mkdir(path.join(tempDir, "client"), { recursive: true });
  await fs.promises.mkdir(path.join(tempDir, "server"), { recursive: true });
  const entryFilePath = path.join(tpressConfig.entryFile);
  const content = fs.readFileSync(entryFilePath, "utf8");
  await preprocessTpressFile(content, entryFilePath);
}

main().catch((err) => {
  console.error("Error during preprocessing:", err);
  process.exit(1);
});
