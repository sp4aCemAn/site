export const getPublicPath = (path: string) => {
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

  // 1. If the path is already an absolute http(s) URL, return it as-is.
  if (/^https?:\/\//i.test(path)) return path;

  // 2. Collapse a protocol-relative prefix so it can never become a
  //    network-path reference to another host.
  const localPath = path.startsWith("//") ? path.replace(/^\/+/, "/") : path;

  // 3. If the path is absolute for the current domain (starts with /),
  //    prepend basePath on GitHub Pages.
  if (localPath.startsWith("/")) {
    return basePath ? `${basePath}${localPath}` : localPath;
  }

  // 4. Relative path: prefix basePath (or a single leading slash).
  return `${basePath}/${localPath.replace(/^\/+/, "")}`;
};
