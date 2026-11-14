import type { TrackDefinition } from '../../core/types';
import { sunnyCircuit } from './sunnyCircuit';
import { duneDrift } from './duneDrift';
import { frostbiteFalls } from './frostbiteFalls';
import { neonNexus } from './neonNexus';
import { crossroadsCircuit } from './crossroadsCircuit';
import { validateAllTracks } from './validate';

export { sunnyCircuit, duneDrift, frostbiteFalls, neonNexus };

/** The single collection circuit. Original definitions remain as building blocks. */
export const TRACKS: TrackDefinition[] = [crossroadsCircuit];

/** Look up a track by id; falls back to the first track for unknown ids. */
export function getTrackDef(id: string): TrackDefinition {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}

if (import.meta.env.DEV) {
  validateAllTracks(TRACKS);
}
