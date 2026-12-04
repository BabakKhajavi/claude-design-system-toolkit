const swc = (parser) => ["@swc/jest", {
  jsc: { parser, transform: { react: { runtime: "automatic" } } },
}];

module.exports = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/test/setup.ts"],
  resolver: "<rootDir>/test/resolve-source.cjs",
  transform: {
    "^.+\\.tsx$": swc({ syntax: "typescript", tsx: true }),
    "^.+\\.ts$": swc({ syntax: "typescript" }),
    "^.+\\.[cm]?jsx?$": swc({ syntax: "ecmascript", jsx: true }),
  },
  moduleNameMapper: {
    "\\.css$": "identity-obj-proxy",
  },
};
