// convex-test is written for Vitest: an ES module that uses import.meta.glob. We always pass our own module list, so that part is never needed.
const ts = require('typescript');
module.exports = {
  process: (source) => ({
    code: ts.transpileModule(source.replace(/import\.meta\.glob\([^)]*\)/g, '{}'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText,
  }),
};
