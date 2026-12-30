export function worldBankCountry(item){
 const code=String(item?.id || ''),name=String(item?.name || '').trim();
 if(!/^[A-Z0-9]{3}$/.test(code)||!name)return null;
 const aggregate=item.region?.id==='NA',domain=aggregate?'finance':'geography',pack='wb-countries-'+domain;
 return {id:'wb-country-'+code.toLowerCase(),pack,name,type:'reference',domain,virtual:true,
  summary:([item.region?.value,item.incomeLevel?.value].filter(Boolean).join(' · ') || 'World Bank economy group').slice(0,240),
  url:'https://data.worldbank.org/country/'+code.toLowerCase(),source:'https://api.worldbank.org/v2/country?format=json',
  tags:['world-bank',aggregate?'economy-group':'country'],pricing:'unknown',
  wbCountrySource:{code,region:item.region?.value?.trim() || '',income:item.incomeLevel?.value || '',aggregate}};
}
