import type { TrackDefinition } from '../../core/types';
import { sunnyCircuit } from './sunnyCircuit';
import { duneDrift } from './duneDrift';
import { frostbiteFalls } from './frostbiteFalls';
import { neonNexus } from './neonNexus';

/** One closed course: long meadow start, dune crest, snowy sweepers, city bends. */
export const crossroadsCircuit: TrackDefinition = {
  ...sunnyCircuit,
  id: 'crossroads_circuit', name: 'Crossroads Circuit', laps: 3, difficulty: 2,
  description: 'One circuit through green meadows, sandstone dunes, snowy ridges and a glowing city.',
  halfWidth: 8.5, halfWidths: undefined, wallHalfWidthFactor: 1.45,
  controlPoints: [
    {x:0,y:0,z:0}, {x:0,y:0,z:-85}, {x:0,y:1,z:-170},
    {x:25,y:2,z:-215}, {x:75,y:4,z:-240}, {x:140,y:5,z:-240},
    {x:200,y:7,z:-220}, {x:235,y:8,z:-180}, {x:240,y:6,z:-120},
    {x:218,y:4.5,z:-91}, {x:228,y:3,z:-60}, {x:248,y:1,z:-32},
    {x:250,y:0,z:8}, {x:250,y:0,z:45},
    {x:240,y:0,z:100}, {x:220,y:0,z:145}, {x:170,y:0,z:160},
    {x:135,y:0,z:162}, {x:112,y:0,z:145}, {x:112,y:0,z:117},
    {x:88,y:0,z:97}, {x:64,y:0,z:101}, {x:46,y:0,z:121},
    {x:20,y:0,z:113}, {x:4,y:0,z:84}, {x:0,y:0,z:40},
  ],
  itemBoxRows: [.10,.36,.60,.85], boostPads: [.19,.43,.71,.93],
  regions: [
    {start:0,end:.28,name:'Meadow Run',theme:'grassland',palette:sunnyCircuit.palette},
    {start:.28,end:.51,name:'Dune Pass',theme:'desert',palette:duneDrift.palette},
    {start:.51,end:.74,name:'Frost Ridge',theme:'snow',palette:frostbiteFalls.palette},
    {start:.74,end:1,name:'City Sprint',theme:'neon',palette:neonNexus.palette},
  ],
};
