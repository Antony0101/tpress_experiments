import path from "path";

export default {
  siteTitle: "My Tpress Site",
  siteDescription: "A site powered by Tpress and Esbuild",
  outputDir: path.resolve("./dist"),
  tempDir: path.resolve("./.tpress_temp"),
  entryFile: path.resolve("./index.tpress"),
  serverPort: 3001,
};
