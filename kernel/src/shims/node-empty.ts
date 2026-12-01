export const existsSync = () => false;
export const readFileSync = () => "";
export const writeFileSync = () => {};
export const mkdirSync = () => {};
export const readdirSync = () => [];
export const statSync = () => ({
  size: 0,
  mtimeMs: 0,
  isFile: () => false,
  isDirectory: () => false,
});
export const readFile = async () => "";
export const writeFile = async () => {};
export const mkdir = async () => {};
export const readdir = async () => [];
export const stat = async () => ({ size: 0, mtimeMs: 0 });
export const sep = "/";
export const join = (...parts: string[]) => parts.filter(Boolean).join("/").replace(/\/+/g, "/");
export const resolve = (...parts: string[]) => parts.filter(Boolean).join("/").replace(/\/+/g, "/");
export const dirname = (p: string) => p.split("/").slice(0, -1).join("/") || "/";
export const basename = (p: string) => p.split("/").pop() || "";
export const extname = (p: string) => {
  const b = basename(p);
  const idx = b.lastIndexOf(".");
  return idx >= 0 ? b.slice(idx) : "";
};

export default {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  statSync,
  readFile,
  writeFile,
  mkdir,
  readdir,
  stat,
  sep,
  join,
  resolve,
  dirname,
  basename,
  extname,
};
