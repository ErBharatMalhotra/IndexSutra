export const UK_BILLS_API='https://bills-api.parliament.uk/api/v1/Bills';
export function ukBill(b){
 if(!Number.isSafeInteger(b?.billId) || b.billId<1 || typeof b.shortTitle!=='string' || !b.shortTitle.trim())return null;
 const id='uk-bill-'+b.billId;
 return {id,pack:'uk-bills',name:b.shortTitle.trim().slice(0,200),type:'reference',domain:'law',virtual:true,
  summary:('UK Parliament · '+(b.isAct?'Act':b.billWithdrawn?'Withdrawn bill':'Bill')+' · '+(b.currentStage?.description || 'Stage not recorded')).slice(0,240),
  url:'https://bills.parliament.uk/bills/'+b.billId,source:UK_BILLS_API+'/'+b.billId,
  tags:['uk','parliament','legislation'],pricing:'unknown',
  ukBillSource:{id:b.billId,isAct:b.isAct===true,withdrawn:b.billWithdrawn || null,defeated:b.isDefeated===true,
   stage:b.currentStage?.description || null,house:b.currentHouse || null,updated:b.lastUpdate || null}};
}
