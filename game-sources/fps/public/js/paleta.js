export const FACCOES = ['E','B'];
export const PALETA = {
  E: {base:'#568fda', escura:'#315f9c', palida:'#bddaff'},
  B: {base:'#d6676d', escura:'#9c3e43', palida:'#ffc9cc'},
};
export const NEUTRO = {base:'#999999', escura:'#777777', palida:'#dddddd'};
export const ESPELHO = PALETA.B;
export const tons = id => PALETA[id] || NEUTRO;
export const num = hex => parseInt(hex.slice(1),16);
export const BASE_POR_FACCAO = Object.fromEntries(FACCOES.map(id=>[id,PALETA[id].base]));
