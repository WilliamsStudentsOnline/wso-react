declare module "dom-to-image" {
  const domtoimage: {
    toPng: (
      node: Node,
      options?: { bgcolor?: string; style?: Record<string, string> }
    ) => Promise<string>;
  };
  export default domtoimage;
}
