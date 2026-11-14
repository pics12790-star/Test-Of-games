import type { Difficulty } from '../core/types';
export const RACING_SCORE_VERSION='racing-crossroads-v1';
export const ROSTER_SEED=0x51a7;
export const RACING_REFERENCE_VERSION='engineering-speed-v1';
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export type RaceScoreInput={finished:boolean;place:number;racerCount:number;progress:number;time:number;courseDistance:number;baseSpeed:number;offroadSeconds:number;wrongWaySeconds:number;soloWallImpulse:number;respawns:number};
/** Provisional engineering references, not empirical percentiles or expert lap records. */
export function racingScore(m:RaceScoreInput){
  const valid=m.courseDistance>0&&m.baseSpeed>0&&m.racerCount>=2;
  const fast=valid?m.courseDistance/(m.baseSpeed*.8):0;
  const slow=valid?m.courseDistance/(m.baseSpeed*.35):0;
  if(!m.finished)return {achievement:150*clamp(m.progress),time:0,control:0,total:150*clamp(m.progress),fastReferenceSeconds:fast,slowReferenceSeconds:slow};
  const place=Math.max(1,Math.min(m.racerCount,m.place));
  const achievement=700*(1-.75*(place-1)/Math.max(1,m.racerCount-1));
  const time=valid&&m.time>0?200*clamp((slow-m.time)/(slow-fast)):0;
  // Fixed references: waiting on the road cannot dilute off-road/wrong-way penalties.
  const penalty=valid?m.offroadSeconds/fast+m.wrongWaySeconds/fast+m.soloWallImpulse/(3*m.baseSpeed)+.15*m.respawns:1;
  const control=valid?100*clamp(1-penalty):0;
  return {achievement,time,control,total:Math.min(1000,achievement+time+control),fastReferenceSeconds:fast,slowReferenceSeconds:slow};
}
export type RaceSession={
  assessment?:ReturnType<typeof racingScore>;
  version:string;id:string;runId:string|null;attemptId:string|null;replayId:string|null;previousId:string|null;
  startedAt:number;endedAt:number|null;status:'grid'|'racing'|'completed'|'partial'|'interrupted';
  difficulty:Difficulty;characterId:string;kartClass:string;trackId:string;laps:number;racerCount:number;
  trackLength:number;baseSpeed:number;configuration:string;roster:string[];rosterSeed:number;automated:boolean;
  hasStarted:boolean;activeMs:number;raceSeconds:number;place:number;progress:number;rawProgress:number;
  finishTime:number|null;itemRemaining:string;counters:Record<string,number>;awarded:Record<string,number>;used:Record<string,number>;
  lapTimes:number[];checkpoints:{lap:number;index:number;raceTime:number;segmentSeconds:number;place:number}[];
  recoveries:{startedAt:number;endedAt:number|null;causes:string[]}[];
  samples:{raceTime:number;progress:number;place:number;speed:number;gapAhead:number|null;gapBehind:number|null}[];
  events:{type:string;raceTime:number;activeMs:number;[key:string]:unknown}[];truncated:boolean;storageAvailable:boolean;
};
