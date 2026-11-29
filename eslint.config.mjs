import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescriptConfig from "eslint-config-next/typescript";

const eslintConfig = [
  ...coreWebVitals,
  ...typescriptConfig,
  { ignores: [".next/**", "node_modules/**", "out/**", "next-env.d.ts", ".wrangler/**"] },
];

export default eslintConfig;
