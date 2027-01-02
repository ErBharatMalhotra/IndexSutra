export function ianaService(fields) {
 const name=String(fields['Service Name'] || ''),port=String(fields['Port Number'] || ''),
  transport=String(fields['Transport Protocol'] || '');
 if(!/^[a-z0-9][a-z0-9-]{0,62}$/i.test(name) || !/^\d{1,5}$/.test(port) ||
   Number(port)>65535 || !['tcp','udp','sctp','dccp'].includes(transport))return null;
 const id='iana-service-'+port+'-'+transport;
 return {id,pack:'iana-services',name:name+' · '+port+'/'+transport,type:'reference',domain:'infrastructure',
  virtual:true,summary:('IANA service registration · '+String(fields.Description || name)).slice(0,240),
  url:'https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?port='+port+'&transport='+transport,
  source:'https://www.iana.org/assignments/service-names-port-numbers/',
  tags:['iana','network','service-registry'],pricing:'unknown',
  ianaServiceSource:{name,port:Number(port),transport,description:String(fields.Description || '').slice(0,300),
   references:String(fields.Reference || '').slice(0,300)}};
}
