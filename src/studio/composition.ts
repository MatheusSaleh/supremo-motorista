import type { CameraKeyframe, CameraPose } from './CinematicCamera';

export const formats = {
  vertical: { width: 1080, height: 1920, safe: [12, 16, 20, 8] },
  horizontal: { width: 1920, height: 1080, safe: [8, 8, 12, 8] },
} as const;
export type Format = keyof typeof formats;

export const duration = 9;

export function makeComposition(cockpit: CameraPose) {
  const presets = {
    vertical: {
      'Plano geral': { position: [6, 4, 11], target: [0, 0.9, 0], fov: 62 },
      'Travelling': { position: [5.4, 2.7, 7.5], target: [0, 0.9, 0], fov: 66 },
      'Close': { position: [3, 1.8, 5.8], target: [0, 1, 0.9], fov: 67 },
      'Cockpit': { ...cockpit, fov: 83 },
    },
    horizontal: {
      'Plano geral': { position: [8, 4, 7], target: [0, 0.9, 0], fov: 42 },
      'Travelling': { position: [6, 2.2, 5.5], target: [0, 0.55, 0.25], fov: 46 },
      'Close': { position: [3.7, 1.55, 3.6], target: [0, 0.92, 0.85], fov: 36 },
      'Cockpit': { ...cockpit, fov: 61 },
    },
  } satisfies Record<Format, Record<string, CameraPose>>;
  const createTrack = (format: Format): CameraKeyframe[] => {
    const p = presets[format];
    return [
      { ...p['Plano geral'], time: 0, transition: 'cut' },
      { ...p.Travelling, time: 2, transition: 'cut' },
      {
        ...p.Travelling,
        position: format === 'vertical' ? [-4.7, 2.5, 8] : [-5.7, 2, 5.6],
        time: 5, transition: 'smooth',
      },
      { ...p.Close, time: 6, transition: 'cut' },
      { ...p.Cockpit, time: 8, transition: 'cut' },
    ];
  };
  return { presets, tracks: { vertical: createTrack('vertical'), horizontal: createTrack('horizontal') } };
}
