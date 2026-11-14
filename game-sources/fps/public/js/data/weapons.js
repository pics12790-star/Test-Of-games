export const WEAPONS = {
  ak: { name: 'AK', short: 'AK', dmg: 36, mag: 30, reserve: 90, rate: 0.1, reload: 2.5, spreadHip: 0.024, recoil: 0.008, auto: true },
  m4: { name: 'M4', short: 'M4', dmg: 31, mag: 30, reserve: 90, rate: 0.09, reload: 2.4, spreadHip: 0.02, recoil: 0.007, auto: true },
  scar: { name: 'SCOPED CARBINE', short: 'CARBINE', scope:true, spreadScope:.0025, dmg: 37, mag: 20, reserve: 80, rate: 0.11, reload: 2.5, spreadHip: 0.02, recoil: 0.01, auto: true },
  mp5: { name: 'VECTOR', short: 'VECTOR', dmg: 26, mag: 30, reserve: 120, rate: 0.075, reload: 2.2, spreadHip: 0.03, recoil: 0.005, auto: true },
  shotgun: { name: 'SHOTGUN', short: 'SHOTGUN', dmg: 14, pellets: 9, mag: 7, reserve: 32, rate: 0.9, reload: 3.0, spreadHip: 0.06, recoil: 0.045 },
  awp: { name: 'SNIPER', short: 'SNIPER', dmg: 400, mag: 5, reserve: 25, rate: 1.7, reload: 3.1, spreadHip: 0.075, spreadScope: 0.0008, recoil: 0.055, scope: true, penetration: { surfaces: ['madeira', 'vidro'], maxThickness: 0.28, damageMul: 0.5 } },
  pistol: { name: 'HEAVY PISTOL', short: 'PISTOL', dmg: 50, mag: 8, reserve: 40, rate: 0.25, reload: 1.6, spreadHip: 0.02, recoil: 0.014, scope: false },
  knife: { name: 'KNIFE', short: 'KNIFE', dmg: 55, rate: 0.55, range: 2.4, reload: 0, recoil: 0.02, scope: false },
};
