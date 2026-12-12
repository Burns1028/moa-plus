/** Keep data analysis reproducible across Windows shell versions. */
export const structuredEvidence = "For structured data, read the specification, then process the records directly in one inline shell script. Keep the records on disk and print just the evidence and discrepancies." +
  (process.platform === "win32" ? " Prefer Node.js when available: JSON.parse preserves literal strings across PowerShell versions." : "");
