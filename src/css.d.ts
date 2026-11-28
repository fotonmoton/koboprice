// esbuild is told to load .css files as text (--loader:.css=text)
declare module "*.css" {
  const css: string;
  export default css;
}
