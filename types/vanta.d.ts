declare module "vanta/dist/vanta.waves.min" {
  type VantaWavesOptions = {
    el: HTMLElement;
    THREE: typeof import("three");
    color?: number;
    shininess?: number;
    waveHeight?: number;
    waveSpeed?: number;
    zoom?: number;
    backgroundColor?: number;
    mouseControls?: boolean;
    touchControls?: boolean;
    gyroControls?: boolean;
    minHeight?: number;
    minWidth?: number;
    scale?: number;
    scaleMobile?: number;
  };

  type VantaEffect = {
    destroy: () => void;
  };

  const WAVES: (options: VantaWavesOptions) => VantaEffect;
  export default WAVES;
}
