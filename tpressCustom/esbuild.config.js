import path from "path";
import { fileURLToPath } from "url";

// const __dirname = path.dirname(fileURLToPath(import.meta.url));

import tpressPlugin from "./lib/tpressCompiler/esbuild.plugin.js";

const baseJsx = {
  jsx: "transform", // turn JSX into calls
  jsxFactory: "elements.createElement",
  // jsxFragment: "Fragment",
};

// Dev server configuration
const devConfig = {
  // Entry points
  entryPoints: ["./index.tpress"],

  // Output
  bundle: true,
  outdir: "./dist",

  // Development options
  minify: false,
  sourcemap: "inline",

  // Platform & format
  platform: "browser",
  format: "esm",
  target: ["es2020", "chrome90", "firefox88"],

  ...baseJsx,
  // // React JSX
  // jsx: "automatic",
  // jsxDev: true, // Enable dev mode for better error messages

  // Define global variables
  define: {
    "process.env.NODE_ENV": '"development"',
    __DEV__: "true",
  },

  // Loaders
  loader: {
    ".png": "file",
    ".jpg": "file",
    ".svg": "dataurl",
    ".css": "css",
  },

  // Plugins
  plugins: [tpressPlugin],
  treeShaking: false, // Disable tree-shaking (keep all imports)

  // Asset names
  assetNames: "assets/[name]-[hash]",
  chunkNames: "chunks/[name]-[hash]",

  // Watch mode - will be set via context
  logLevel: "info",
  color: true,

  // Source map options
  sourcesContent: true,

  // Metafile for analysis
  metafile: true,

  // Handle external dependencies (optional)
  // external: ['react', 'react-dom'],

  // Public path for assets
  publicPath: "/",

  // Write to disk
  write: true,

  // Keep names for better debugging
  keepNames: true,
};

// Server-side bundle config
const serverConfig = {
  ...devConfig,
  entryPoints: ["./index.tpress"],
  outdir: "./dist/server",
  platform: "node",
  format: "esm",
  target: "node18",
  packages: "external", // Don't bundle node_modules for server
  banner: {
    js: `import { createRequire } from 'module';
const require = createRequire(import.meta.url);`,
  },
};

export { devConfig, serverConfig };
