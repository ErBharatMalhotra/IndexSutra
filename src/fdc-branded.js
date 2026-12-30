import {createHash} from 'node:crypto';
export function brandedFood(row) {
  if(!/^\d+$/.test(row?.id || '') || !/^\d{8,14}$/.test(row?.gtin || '') ||
     !row.country?.trim() || !row.brand?.trim() || !row.title?.trim())return null;
  const key=createHash('sha256').update(row.gtin+'|'+row.country).digest('hex').slice(0,24);
  const pack='fdc-brand-'+key.slice(0,2);
  return {id:pack+'-'+key,pack,name:row.title,type:'reference',domain:'food',virtual:true,
    summary:('USDA FoodData Central · '+row.brand+' · '+row.country+(row.category?' · '+row.category:'')).slice(0,240),
    url:'https://fdc.nal.usda.gov/food-details/'+row.id+'/nutrients',
    source:'https://fdc.nal.usda.gov/download-datasets/',
    tags:['food','usda','fooddata-central','branded-food'],pricing:'unknown',
    fdcBrandedSource:{fdcId:row.id,gtin:row.gtin,country:row.country,brand:row.brand,
      category:row.category,modified:row.modified,license:'CC0-1.0'}};
}
