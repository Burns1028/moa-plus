/** Keep data analysis reproducible across Windows shell versions. */
export const structuredEvidence = "For structured data, read the specification and use a single script to parse the source files, compute results and check all fields together. Print only key evidence and discrepancies." +
  (process.platform === "win32" ? " On Windows use Node.js when available so JSON timestamps stay literal strings." : "");
