const categories={
 energy:'energy',climate:'environment',water:'environment',garden_plants:'agriculture',
 security_safety:'security',computers_network:'infrastructure',ai_voice:'ai',
 media_entertainment:'media',news_social_media:'media',vehicles_transport:'transport',
 presence_location:'mobile',health_wellbeing:'health',productivity_information:'productivity',
 appliances_cleaning:'lifestyle',lighting:'lifestyle',plugs_switches:'infrastructure',
 blinds_curtains:'lifestyle',weather_alerts:'environment',diy_makers:'engineering',
 hubs_protocols:'infrastructure',sensors:'engineering',messaging_notifications:'productivity',
 helpers:'productivity',pets:'biology',other_ecosystems:'infrastructure'};
export function homeAssistantIntegration(slug,item,revision) {
 if(!/^[a-z0-9_]+$/.test(slug) || item?.domain!==slug || typeof item.name!=='string' ||
    !item.name.trim() || !/^[a-f0-9]{40}$/.test(revision))return null;
 const listed=Array.isArray(item.categories) ? item.categories.filter(c=>typeof c==='string' && /^[a-z0-9_.]+$/.test(c)) : [];
 const domain=listed.map(c=>categories[c.split('.')[0]]).find(Boolean) || 'infrastructure';
 const id=slug.replace(/_/g,'-');
 return {id:'ha-integrations-'+domain+'-'+id,pack:'ha-integrations-'+domain,name:item.name.trim().slice(0,200),type:'plugin',domain,virtual:true,
  summary:('Home Assistant integration · '+slug).slice(0,240),url:'https://www.home-assistant.io/integrations/'+slug+'/',
  source:'https://github.com/home-assistant/core/blob/'+revision+'/homeassistant/components/'+slug+'/manifest.json',
  tags:[...new Set(['home-assistant','integration',domain])],pricing:'unknown',
  homeAssistantSource:{slug,categories:listed,iotClass:typeof item.iot_class==='string'?item.iot_class:null,
   integrationType:typeof item.integration_type==='string'?item.integration_type:null,
   qualityScale:typeof item.quality_scale==='string'?item.quality_scale:null,revision}};
}
