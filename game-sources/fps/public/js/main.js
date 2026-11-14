import * as THREE from 'three';
import {FPSMetrics} from './fps-metrics.js';
import { Game } from './game.js';
import { CHARACTERS } from './characters.js';
import { preloadCharacterAssets, hasModel } from './glbchars.js';
import { preloadAuthoredFamilies } from './authoredvm.js';
import { WEAPON_IDS, preloadWeapons } from './weapons.js';
import { WEAPONS } from './data/weapons.js';
import { initTextures } from './textures.js';
import { MAPS, DEFAULT_MAP, carregaMapa } from './maps.js';
import { preloadMapProps } from './mapprops.js';
import { Sfx } from './audio.js';
import { AdaptiveGraphics, GRAPHICS_STORAGE_KEY, graphicsProfile, normalizeGraphicsMode } from './graphics.js';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const qa = query.get('qa') === '1';
const sfx = new Sfx();
sfx.speechEnabled = false;
let renderer, textures, game, loading = false;
let generation = 0;
let adaptiveGraphics;
const graphicsSelect = $('trial-graphics');
let savedGraphics = 'auto';
try { savedGraphics = localStorage.getItem(GRAPHICS_STORAGE_KEY) || 'auto'; } catch {}
graphicsSelect.value = normalizeGraphicsMode(query.get('q') || savedGraphics);

function createRenderer(profile) {
  const result = new THREE.WebGLRenderer({ antialias: profile.antialias, powerPreference: 'high-performance' });
  result.setSize(innerWidth, innerHeight);
  result.setPixelRatio(1);
  result.shadowMap.enabled = true;
  result.shadowMap.type = THREE.PCFSoftShadowMap;
  result.outputColorSpace = THREE.SRGBColorSpace;
  result.toneMapping = THREE.ACESFilmicToneMapping;
  result.toneMappingExposure = 1.25;
  $('game-container').appendChild(result.domElement);
  result.domElement.addEventListener('webglcontextlost', handleContextLost);
  return result;
}
function handleContextLost(event) {
  if (event.currentTarget !== renderer?.domElement) return;
  event.preventDefault();
  game?.setPaused(true);
  showError('Graphics were interrupted. Reload this page to continue.');
}

function showError(message) {
  $('trial-error').textContent = message;
  $('trial-error').hidden = false;
  $('trial-menu').classList.remove('hidden');
}

const embedded=parent!==window&&query.get('collection')==='1';
function toMenu() {
  if(embedded&&game){window.dispatchEvent(new CustomEvent('collection:continue-request'));return;}
  game?.metrics.finish('partial');
  generation++;
  game?.dispose();
  game = null;
  window.__game = null;
  adaptiveGraphics = null;
  document.exitPointerLock?.();
  $('trial-menu').classList.remove('hidden');
}

async function startMatch(event) {
  event?.preventDefault();
  if (loading) return;
  if(embedded&&game){window.dispatchEvent(new CustomEvent('collection:restart-request'));return;}
  game?.metrics.finish('partial');
  loading = true;
  const launch = ++generation;
  $('trial-start').disabled = true;
  $('trial-error').hidden = true;
  $('trial-loading').hidden = false;
  $('trial-loading').textContent = 'Loading arena, teams and weapons…';
  $('trial-menu').classList.remove('hidden');
  sfx.ensure();
  try {
    game?.dispose();
    game = null;
    const graphicsMode = normalizeGraphicsMode(graphicsSelect.value);
    const profile = graphicsProfile(graphicsMode, devicePixelRatio);
    adaptiveGraphics = new AdaptiveGraphics(graphicsMode, devicePixelRatio);
    // Antialiasing is a context attribute; changing it requires a new renderer.
    if (renderer && renderer.getContext().getContextAttributes()?.antialias !== profile.antialias) {
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.forceContextLoss();
      renderer.dispose(); renderer.domElement.remove(); renderer = null;
    }
    renderer ||= createRenderer(profile);
    try { localStorage.setItem(GRAPHICS_STORAGE_KEY, graphicsMode); } catch {}
    textures ||= initTextures();
    await carregaMapa();
    const primaryWeapon = 'ak';
    const firstPersonLoadout = [primaryWeapon, 'pistol', 'knife'];
    await Promise.all([
      preloadCharacterAssets(['trapfunk'], { weapons: WEAPON_IDS }),
      preloadWeapons(WEAPON_IDS),
      preloadAuthoredFamilies(firstPersonLoadout),
      sfx.loadManifest('7807433b795d').then(() => Promise.all([sfx.preloadWeaponSamples(WEAPON_IDS), sfx.preloadFoleySamples()])),
      preloadMapProps(MAPS[DEFAULT_MAP].props),
    ]);
    if (launch !== generation) return;
    if (!hasModel('trapfunk')) throw new Error('The Trapfunk model could not load. Please reload and try again.');
    const difficulty = 'normal'; // Round 1; Game updates every bot at each round start.
    const base = CHARACTERS[0];
    $('pause-graphics').value=graphicsMode;
    const settings = { sens:1, invertY:false, vol:menuMuted?0:.7, quality:profile.quality, graphicsMode,
      renderPixelRatio:profile.pixelRatio, renderShadows:profile.shadows, speech:false,
      wpnMode:'all', bots:4, allyBots:3, enemyBots:4, rounds:3, difficulty, camView:'first', grenades:false,
      primaryWeapon, fxFlash:'normal' };
    const matchRoster = {
      allyDefs: Array.from({length:3}, (_, i) => ({...base, team:'E', name:'Blue ' + (i + 2)})),
      enemyDefs: Array.from({length:4}, (_, i) => ({...base, team:'B', name:'Red ' + (i + 1)})),
    };
    let resultSaved = false;
    game = new Game({ renderer, textures, sfx, settings, playerCharId:'trapfunk', playerTeam:'E',
      playerFaction:'E', enemyFaction:'B', nickname:'You',
      mapId:DEFAULT_MAP, ctf:false, roundsMax:3, testMode:qa, mobile:matchMedia('(pointer: coarse)').matches,
      matchRoster, matchWeapons:['m4', 'mp5', 'awp', 'ak', 'shotgun', 'scar', 'awp'], recordTraining:false,
      onQuit:toMenu,
      onMatchEnd:result => {
        if (resultSaved) return;
        resultSaved = true;
        const record = { schemaVersion:1, gameId:'fps-pool-deathmatch', completed:true, ...result };
        window.__fpsResult = record;
        const performance=game.metrics.finish('completed',record.won?'win':'loss');
        window.dispatchEvent(new CustomEvent('collection:complete',{detail:{outcome:record.won?'win':'loss',performance}}));
        try { localStorage.setItem('fps-trial-last-result'+(qa?':qa':''), JSON.stringify(record)); } catch {}
      },
    });
    game.metrics=new FPSMetrics(game);
    game.onPauseChange=()=>{game?.metrics.clock();reportControls();};
    game.onOpenSettings = () => game?.setPaused(true);
    game.onToggleSpeech = () => false;
    window.__game = game;
    window.__fpsTrial = { weapons:WEAPON_IDS, map:DEFAULT_MAP, model:'trapfunk', settings };
    $('trial-menu').classList.add('hidden');
    game.start();
    reportControls();
    if (!qa && !game.mobile) game._requestLock();
  } catch (error) {
    console.error(error);
    game?.dispose();
    game = null;
    showError(error.message || 'Could not start the match. Reload and try again.');
  } finally {
    loading = false;
    $('trial-start').disabled = false;
    $('trial-loading').hidden = true;
  }
}

$('trial-form').addEventListener('submit', startMatch);
$('btn-resume').onclick = () => game?.resume();
$('btn-restart').onclick = startMatch;
$('btn-again').onclick = startMatch;
$('btn-quit').onclick = toMenu;
$('btn-menu').onclick = toMenu;
addEventListener('resize', () => { renderer?.setSize(innerWidth, innerHeight); game?.onResize(); });

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const frameSeconds = clock.getDelta();
  let remaining = Math.min(frameSeconds, .2);
  if (!game) return;
  if(document.hidden||!document.hasFocus()){game.setPaused(true);game.metrics.clock();return;}
  try {
    const budget = adaptiveGraphics?.observe(frameSeconds, !document.hidden && !game.paused && game.state === 'live');
    if (budget) game.applyRenderBudget(budget);
    for (let step = 0; step < 4 && remaining > 1e-6; step++) {
      const dt = Math.min(.05, remaining);
      remaining -= dt;
      game.metrics.tick(dt);
      game.update(dt, remaining <= 1e-6 || step === 3);
    }
  } catch (error) {
    console.error(error);
    game.setPaused(true);
    showError('The match stopped: ' + error.message);
  }
}
function controls(){return {muted:false,soundSupported:false,paused:!!game?.paused,pauseSupported:!!game&&['live','countdown'].includes(game.state)};}
function reportControls(){window.dispatchEvent(new CustomEvent('collection:controls',{detail:controls()}));}
addEventListener('collection:command',event=>{const r=event.detail;if(!['set-paused','finish-attempt'].includes(r?.command))return;let ok=true,completedOutcome,performance;
 if(r.command==='set-paused'){ok=controls().pauseSupported;if(ok)r.value?game.setPaused(true):game.resume();}
 else{game?.setPaused(true);const s=game?.metrics.session;performance=s?.hasStarted?game.metrics.finish('partial'):null;completedOutcome=s?.status==='completed'?s.outcome:s?.hasStarted?'partial':'skipped';}
 window.dispatchEvent(new CustomEvent('collection:command-result',{detail:{requestId:r.requestId,command:r.command,ok,controls:controls(),...(completedOutcome?{completedOutcome,performance}:{})}}));
});
addEventListener('blur',()=>game?.setPaused(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)game?.setPaused(true);});
reportControls();window.dispatchEvent(new Event('fps:ready'));
loop();
if (qa && query.get('auto') === '1') startMatch();

// Pause-menu preferences remain inside the arena UI.
let menuMuted=false,menuVolume=1;
$('pause-sound').onclick=()=>{if(!menuMuted)menuVolume=game?.settings.vol??sfx.vol??1;menuMuted=!menuMuted;const value=menuMuted?0:menuVolume;if(game)game.settings.vol=value;sfx.setVolume(value);$('pause-sound').textContent=menuMuted?'SOUND: OFF':'SOUND: ON';$('pause-sound').setAttribute('aria-pressed',String(!menuMuted));};
$('pause-graphics').value=graphicsSelect.value;
$('pause-graphics').onchange=()=>{const value=normalizeGraphicsMode($('pause-graphics').value);graphicsSelect.value=value;try{localStorage.setItem(GRAPHICS_STORAGE_KEY,value);}catch{}adaptiveGraphics=new AdaptiveGraphics(value,devicePixelRatio);const profile=graphicsProfile(value,devicePixelRatio);if(game){game.settings.quality=profile.quality;game.settings.graphicsMode=value;game.applyRenderBudget(profile);}};
