/**
 * Hands an exported CSV to the browser as a download. Resolves true once the
 * download has been started (the browser shows it, which is the confirmation).
 */
export async function saveCsv(fileName: string, contents: string): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([contents], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked later: some browsers read the blob after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return true;
}
