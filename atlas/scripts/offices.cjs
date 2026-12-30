const fs=require('fs')
const reg=require('../data/registry.json')
const norm=s=>s.replaceAll('&rsquo;',"'").replaceAll('&ccedil;','ç').replaceAll('&Aring;','Å').normalize('NFD').replace(/[^A-Za-z]/g,'').toLowerCase()
const agency={}
const aliases={saintmartin:'SXM',swaziland:'SWZ',unitedrepublicoftanzania:'TZA',bruneidarussalam:'BRN',chinahongkongsar:'HKG',chinamacaosar:'MAC',korearepublicof:'KOR',laopeoplesdemocraticrepublic:'LAO',stateofpalestine:'PSE',syrianarabrepblic:'SYR',czechrepublic:'CZE',russianfederation:'RUS',micronesiafederatedstatesof:'FSM',turkey:'TUR',caboverde:'CPV',cotedivoire:'CIV'}
for(const m of fs.readFileSync('data/raw/offices.html','utf8').matchAll(/<strong>([^<>]+)<\/strong>(?:(?!<strong>)[\s\S])*?href="([^"]+)"[^>]*>([^<]+)/gi)){
 const key=norm(m[1]),id=aliases[key]||reg.find(c=>norm(c.name_en)===key)?.iso3
 if(!id){console.log(m[1]);continue}
 agency[id]={name:m[3].replaceAll('&amp;','&').trim().replace(/\s+/g,' '),url:m[2].trim().replace(/^http:/,'https:'),via:'UNSD'}
}
console.log(reg.filter(c=>!agency[c.iso3]).map(c=>c.iso3).join(' '))
fs.writeFileSync('data/offices.json',JSON.stringify(agency,null,2))
