const fallbackPath = "/dashboard";

export function safeInternalPath(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return fallbackPath;
  }

  try {
    const url = new URL(value, "https://applyx.invalid");
    if (url.origin !== "https://applyx.invalid") return fallbackPath;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallbackPath;
  }
}
