/** Only R2's specific missing-multipart condition proves that no pending commit can complete. */
export function noSuchMultipart(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  if (
    "code" in error &&
    (error.code === 10024 ||
      error.code === "10024" ||
      error.code === "NoSuchUpload")
  )
    return true;
  return error instanceof Error && /\(10024\)/.test(error.message);
}
