export const UPGRADE_GROUPS = Object.freeze({core:['damage','cooldown','speed','range'],superpowers:['splash','lightning','slow']});
const labels={damage:'Power',cooldown:'Fire rate',speed:'Shot speed',range:'Reach',splash:'Blast',lightning:'Chain',slow:'Frost'};
export function upgradeAnalysis(session){
  const purchases=session.purchases||[],levels=session.finalUpgrades||session.currentUpgrades||Object.fromEntries(purchases.map(row=>[row.id,row.level]));
  const groups={};
  for(const [name,ids]of Object.entries(UPGRADE_GROUPS)){
    const rows=purchases.filter(row=>ids.includes(row.id)),spent=rows.reduce((n,row)=>n+row.cost,0);
    groups[name]={spent,purchases:rows.length,levels:Object.fromEntries(ids.map(id=>[id,levels[id]||0])),byUpgrade:ids.map(id=>({id,label:labels[id],purchases:rows.filter(row=>row.id===id).length,spent:rows.filter(row=>row.id===id).reduce((n,row)=>n+row.cost,0)}))};
  }
  const core=groups.core.levels,coreTotal=Object.values(core).reduce((a,b)=>a+b,0),superTotal=Object.values(groups.superpowers.levels).reduce((a,b)=>a+b,0);
  const coreStyle=!coreTotal?'No core upgrades':(core.damage+core.cooldown)/coreTotal>=.6?'Damage and fire-rate core':core.range/coreTotal>=.4?'Reach-led core':core.speed/coreTotal>=.4?'Projectile-speed core':'Mixed core';
  const topSuper=Object.entries(groups.superpowers.levels).sort((a,b)=>b[1]-a[1])[0];
  const superStyle=!superTotal?'No superpowers':topSuper[1]/superTotal>=.6?labels[topSuper[0]]+'-led superpowers':'Mixed superpowers';
  const firstSuper=purchases.find(row=>UPGRADE_GROUPS.superpowers.includes(row.id));
  const totalSpent=groups.core.spent+groups.superpowers.spent;
  return {label:coreStyle+' + '+superStyle,interpretation:'Describes observed upgrade allocation; it does not prove intent, effectiveness or enjoyment.',groups,totalSpent,coreSpendPercent:totalSpent?Math.round(groups.core.spent/totalSpent*100):0,
    opening:purchases.slice(0,6).map(row=>labels[row.id]||row.id),firstSuperpower:firstSuper?{id:firstSuper.id,round:firstSuper.round,activeMs:firstSuper.activeMs}:null,
    byRound:(session.rounds||[]).map(row=>({round:row.round,...upgradeAnalysisGroups(row.purchases||[])})),
    planChanges:(session.events||[]).filter(row=>['life-lost','retry'].includes(row.type)).map(row=>({type:row.type,round:row.round,at:row.at,upgrades:row.upgrades,decisionDelayMs:row.decisionDelayMs}))};
}
function upgradeAnalysisGroups(rows){return Object.fromEntries(Object.entries(UPGRADE_GROUPS).map(([group,ids])=>[group,{spent:rows.filter(row=>ids.includes(row.id)).reduce((sum,row)=>sum+row.cost,0),sequence:rows.filter(row=>ids.includes(row.id)).map(row=>({id:row.id,level:row.level,activeMs:row.activeMs}))}]))}
export function compareCampaigns(a,b){
  if(!a)return b;if(!b)return a;
  if(a.version!==b.version||a.difficulty!==b.difficulty)return null;
  const rank={win:4,loss:2,restarted:1};
  const left=[rank[a.outcome]||0,a.score?.total||0,a.roundReached||0,a.bestBossDamage||0,a.livesRemaining||0];
  const right=[rank[b.outcome]||0,b.score?.total||0,b.roundReached||0,b.bestBossDamage||0,b.livesRemaining||0];
  for(let i=0;i<left.length;i++)if(left[i]!==right[i])return left[i]>right[i]?a:b;
  return a;
}
export function campaignComparison(session,sessions){
  const prior=sessions.find(row=>row.id===session.previousCampaignId);
  if(!prior)return {previousCampaignId:null,bestCampaignId:session.id,status:'First observed attempt'};
  let best=compareCampaigns(prior,session);
  if(best){let ancestor=prior;const visited=new Set([session.id]);while(ancestor&&!visited.has(ancestor.id)){visited.add(ancestor.id);if(ancestor.version===session.version&&ancestor.difficulty===session.difficulty)best=compareCampaigns(best,ancestor);ancestor=sessions.find(row=>row.id===ancestor.previousCampaignId);}}
  return {previousCampaignId:prior.id,bestCampaignId:best?.id||null,status:best?'Comparable':'Different difficulty or balance version; no ranking',scoreDelta:(session.score?.total||0)-(prior.score?.total||0),livesLostDelta:(session.livesLost||0)-(prior.livesLost||0),strategyBefore:upgradeAnalysis(prior).label,strategyAfter:upgradeAnalysis(session).label};
}
