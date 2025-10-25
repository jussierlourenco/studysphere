// functions/.eslintrc.js
module.exports = {
  root: true,
  env: {
    es6: true,
    node: true,
  },
  extends: [
    "eslint:recommended",
    "plugin:import/errors",
    "plugin:import/warnings",
    "plugin:import/typescript",
    "google",
    "plugin:@typescript-eslint/recommended",
  ],
  parser: "@typescript-eslint/parser",
  parserOptions: {
    project: ["tsconfig.json", "tsconfig.dev.json"],
    sourceType: "module",
    ecmaVersion: 2020,
  },
  ignorePatterns: [
    "/lib/**/*", // Ignore built files.
    "/generated/**/*", // Ignore generated files.
  ],
  plugins: ["@typescript-eslint", "import"],
  rules: {
    "quotes": ["error", "double"], // Mantém aspas duplas
    "import/no-unresolved": 0,
    "indent": ["error", 2],
    "max-len": "off", // Mantém desligado
    // CORREÇÃO: "object-curly-spacing" removido para usar o padrão do "google" (sem espaços)
    "require-jsdoc": "off",
    "@typescript-eslint/no-explicit-any": "warn",
    // CORREÇÃO: Adicionando vírgulas finais onde o estilo "google" exige
    "comma-dangle": ["error", "always-multiline"],
  },
  // Removido settings temporariamente para simplificar
  // settings: {
  //   'import/resolver': {
  //     typescript: {},
  //   },
  // },
}; // Adicionada vírgula final no objeto principal se necessário pelo estilo
