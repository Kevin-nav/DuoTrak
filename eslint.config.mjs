import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTypescript,
  { ignores: [".next/**", "node_modules/**", ".worktrees/**", "backend/**", "convex/_generated/**", "docs/**", "html/**"] },
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { varsIgnorePattern: "^_" }], "react/no-unescaped-entities": "off" } },
  { files: ["**/*.js"], rules: { "@typescript-eslint/no-require-imports": "off" } },
];
export default config;
