/** Vite 会把 `*.png` 导入转换为资源 URL */
declare module '*.png' {
  const src: string;
  export default src;
}
