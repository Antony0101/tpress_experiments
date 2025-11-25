import tpressConfig from "./tpress.config.js";
import path from "path";

export async function render() {
  const entryFile = tpressConfig.entryFile;
  const outputDir = tpressConfig.outputDir;
  // Dynamically import the built page component from the output directory
  const filePath = path
    .join(path.join(outputDir, "server"), path.basename(entryFile))
    .replace(".tpress", ".js");
  const { default: PageComponent } = await import(filePath);
  console.log(filePath);
  let data = null;
  // if (typeof dataClient === "function") {
  //   try {
  //     data = await dataClient();
  //   } catch (e) {
  //     console.error("dataClient execution failed", e);
  //   }
  // }

  const appHtml = PageComponent({ data });
  const serialized = JSON.stringify(data);
  return `<!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${tpressConfig.siteTitle}</title>
        <meta name="description" content="${tpressConfig.siteDescription}" />
      </head>
      <body>
        <div id="app">${appHtml}</div>
        <script>window.__tpressData = ${serialized};</script>
        <script type="module" src="/index.js"></script>
      </body>
    </html>`;
}
