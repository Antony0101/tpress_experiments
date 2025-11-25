import esbuild from "esbuild";
import fs from "fs";
import express from "express";
import { devConfig, serverConfig } from "./esbuild.config.js";

// Create build contexts for watch mode
async function startDev() {
  console.log("🚀 Starting dev build...\n");

  try {
    // Client build context
    const clientCtx = await esbuild.context(devConfig);

    // Server build context
    const serverCtx = await esbuild.context(serverConfig);

    // Watch both
    await Promise.all([clientCtx.watch(), serverCtx.watch()]);

    console.log("👀 Watching for changes...\n");

    // // Optional: Serve the client bundle
    // const { host, port } = await clientCtx.serve({
    //   servedir: "./dist",
    //   port: 8000,
    //   host: "localhost",
    //   onRequest: (args) => {
    //     console.log(`${args.method} ${args.path} - ${args.status}`);
    //   },
    // });

    // Create Express app
    const app = express();

    // Serve static files (JS bundles, assets)
    app.use(express.static("./dist"));

    // SSR for all routes
    app.get("/", async (req, res) => {
      try {
        // Force fresh import (bypass cache in dev)
        const timestamp = Date.now();
        const { render } = await import(`./server-entry.js?t=${timestamp}`);

        // // Import page component
        // const pageModule = await import(
        //   `./dist/server/index.js?t=${timestamp}`
        // );

        const html = await render();
        //   req.url,
        //   pageModule.default,
        //   pageModule.dataClient

        res.send(html);
      } catch (error) {
        console.error("❌ SSR Error:", error);
        res.status(500).send(`
          <h1>Error</h1>
          <pre>${error.stack}</pre>
        `);
      }
    });

    // Start server
    const PORT = 3000;
    app.listen(PORT, () => {
      console.log(`\n🌐 Server running at http://localhost:${PORT}\n`);
    });
    const host = "localhost";

    console.log(`📦 Client bundle served at http://${host}:${PORT}\n`);

    // Analyze initial build
    const result = await esbuild.build({
      ...devConfig,
      write: false,
      metafile: true,
    });

    const analysis = await esbuild.analyzeMetafile(result.metafile, {
      verbose: false,
      color: true,
    });

    console.log("\n📊 Bundle Analysis:");
    console.log(analysis);

    // Save metafile for external analysis
    await fs.promises.writeFile(
      "./dist/meta.json",
      JSON.stringify(result.metafile, null, 2)
    );

    // Cleanup on exit
    process.on("SIGINT", async () => {
      console.log("\n🛑 Shutting down...");
      await clientCtx.dispose();
      await serverCtx.dispose();
      process.exit(0);
    });
  } catch (error) {
    console.error("❌ Build failed:", error);
    process.exit(1);
  }
}

// Single build (no watch)
async function buildOnce() {
  console.log("🔨 Building...\n");

  try {
    await Promise.all([esbuild.build(devConfig), esbuild.build(serverConfig)]);

    console.log("✅ Build complete!\n");
  } catch (error) {
    console.error("❌ Build failed:", error);
    process.exit(1);
  }
}

// Run based on argument
const isWatch = process.argv.includes("--watch");
if (isWatch) {
  startDev();
} else {
  buildOnce();
}
