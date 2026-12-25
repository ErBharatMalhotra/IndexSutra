export function foodDataRecord(row, category, dataset) {
  const id=String(row.fdc_id || ''), title=String(row.description || '').replace(/\s+/g,' ').trim();
  if (!/^\d+$/.test(id) || !title || !['sr_legacy_food','foundation_food'].includes(dataset) ||
      row.data_type !== dataset) return null;
  const url='https://fdc.nal.usda.gov/food-details/' + id + '/nutrients';
  const label=dataset === 'sr_legacy_food' ? 'SR Legacy' : 'Foundation Foods';
  return {id:'fdc-food-' + id,type:'reference',domain:'food',name:title.slice(0,500),
    summary:('USDA FoodData Central · ' + label + (category ? ' · ' + category : '')).slice(0,240),
    url,source:url,tags:['food','usda','fooddata-central'],pricing:'unknown',reviewedAt:null,
    foodDataSource:{fdcId:id,dataset,category:category || '',publicationDate:String(row.publication_date || '')}};
}
