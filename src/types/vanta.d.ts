declare module "vanta/dist/vanta.clouds.min" {
  const effect: (opts: Record<string, unknown>) => {
    destroy: () => void;
    resize?: () => void;
  };
  export default effect;
}
