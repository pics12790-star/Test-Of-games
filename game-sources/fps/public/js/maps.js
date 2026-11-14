import { withVisibleShotOccluders } from './shot_surfaces.js';
export const DEFAULT_MAP = 'piscina_treta';
export const MAPS = {
  piscina_treta: { name: 'Piscina — Pool Arena', props: ['piscina_armarios', 'piscina_banco', 'piscina_espreguicadeira', 'piscina_escada', 'shoji_screen', 'bath_stool_bucket'] },
};
let loading;
export const resolveMapId = () => DEFAULT_MAP;
export async function carregaMapa() {
  if (!loading) loading = import('./map_piscina.js').then(module => {
    MAPS.piscina_treta.build = withVisibleShotOccluders(module.buildPoolDay);
    return module;
  });
  return loading;
}
export async function comMapaCarregado(id, use) {
  await carregaMapa();
  return use(MAPS.piscina_treta, DEFAULT_MAP);
}
export const mapaCarregado = () => typeof MAPS.piscina_treta.build === 'function';
export const MAP_IDS = [DEFAULT_MAP];
export const MAP_IDS_JOGAVEIS = MAP_IDS;
export const MAPAS_PARADOS = new Set();
export const mapasDoMenu = () => MAP_IDS;
export const mapaParado = () => false;
