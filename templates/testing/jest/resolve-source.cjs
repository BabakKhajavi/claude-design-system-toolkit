// Preserve actual JavaScript imports and support explicit .js imports of TypeScript source.
module.exports = (request, options) => {
  try {
    return options.defaultResolver(request, options);
  } catch (error) {
    if (!/^\.{1,2}\//.test(request) || !request.endsWith(".js")) {
      throw error;
    }
    for (const extension of [".ts", ".tsx"]) {
      try {
        return options.defaultResolver(request.slice(0, -3) + extension, options);
      } catch {
        // Preserve the original resolution error if neither source file exists.
      }
    }
    throw error;
  }
};
