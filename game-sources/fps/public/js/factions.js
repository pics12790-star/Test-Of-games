const teams = {
  E: { id:'E', name:'BLUE ALLIES', tag:'BLUE', color:'#568fda', dark:'#315f9c', ink:'#bddaff' },
  B: { id:'B', name:'RED ENEMIES', tag:'RED', color:'#d6676d', dark:'#9c3e43', ink:'#ffc9cc' },
};
export const FACTIONS = Object.values(teams);
export const FACTION_BY_ID = teams;
export const faction = id => teams[id] || null;
export const factionName = id => teams[id]?.name || 'TEAM';
export const factionTag = id => teams[id]?.tag || 'TEAM';
export const factionColor = (id, dark=false) => teams[id]?.[dark ? 'dark' : 'color'] || '#999999';
export const factionInk = id => teams[id]?.ink || '#eeeeee';
