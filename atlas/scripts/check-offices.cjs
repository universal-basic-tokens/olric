const fs=require('fs'), {promisify}=require('util'), curl=promisify(require('child_process').execFile)
const offices=require('../data/offices.json'),extra={
'ASM GUM VIR MNP PRI USA':['U.S. Bureau of Labor Statistics','www.bls.gov/oes/'],
'BLM MAF GLP GUF MTQ MYT REU SPM':['Insee','www.insee.fr/'],
'CCK CXR NFK':['Australian Bureau of Statistics','www.abs.gov.au/'],
'AFG':['NSIA','nsia.gov.af/'],'ATG':['Statistics Division','statistics.gov.ag/'],'SHN':['St Helena Statistics','www.sainthelena.gov.sh/st-helena/statistics/'],
'BES':['CBS Caribbean Netherlands','www.cbs.nl/en-gb/dossier/caribbean-netherlands'],
'COD':['Institut National de la Statistique','ins-rdc.org/'],'COG':['Institut National de la Statistique','ins-congo.cg/'],'COM':['INSEED','inseed-comores.org/'],
'DMA':['Central Statistical Office','stats.gov.dm/'],'FLK':['Falkland Islands Government','www.falklands.gov.fk/policy/statistics'],
'GGY':['States of Guernsey','www.gov.gg/earnings'],'GIB':['Statistics Office','www.gibraltar.gov.gi/statistics'],'GRD':['Central Statistical Office','stats.gov.gd/'],
'IMN':['Isle of Man Statistics','www.gov.im/categories/data-and-statistics/'],'JEY':['Statistics Jersey','www.gov.je/Government/JerseyInFigures/EmploymentEarnings/'],
'KNA':['Department of Statistics','www.stats.gov.kn/'],'MSR':['Statistics Department','statistics.gov.ms/'],'NCL':['ISEE','www.isee.nc/'],'PYF':['ISPF','www.ispf.pf/'],'SJM':['Statistics Norway','www.ssb.no/en/'],'SOM':['SNBS','nbs.gov.so/'],'TKM':['State Committee on Statistics','stat.gov.tm/'],'TWN':['DGBAS','eng.stat.gov.tw/'],'VCT':['Statistical Office','stats.gov.vc/'],'VGB':['Central Statistics Office','bvi.gov.vg/departments/central-statistics-office'],'WLF':['STSEE','www.statistique.wf/'],'YEM':['Central Statistical Organization','www.cso-yemen.com/'],'KOS':['Kosovo Agency of Statistics','ask.rks-gov.net/'],'JPN':['Ministry of Health, Labour and Welfare','www.mhlw.go.jp/english/database/db-l/'],'TUR':['TÜİK','data.tuik.gov.tr/'],'BEN':['INStaD','instad.bj/'],'POL':['Statistics Poland','stat.gov.pl/en/'],'CHN':['National Bureau of Statistics','www.stats.gov.cn/english/'],'AUS':['Australian Bureau of Statistics','www.abs.gov.au/statistics/labour/earnings-and-working-conditions'],'NZL':['Stats NZ','www.stats.govt.nz/topics/income/'],'DEU':['Destatis','www.destatis.de/EN/Themes/Labour/Earnings/Earnings-Earnings-Differences/_node.html']}
for(const [ids,[name,url]] of Object.entries(extra))for(const id of ids.split(' '))offices[id]={name,url:'https://'+url,via:'candidate'}
const file='data/office-checks.json',result=fs.existsSync(file)?require('../'+file):{}
const todo=Object.entries(offices).filter(([k,v])=>!result[k]||v.url!==result[k].url)
const decode=s=>s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().replaceAll('&amp;','&')
async function inspect([id,v]){
 const r={...v,checked:'2026-12-29',links:[]}
 try{
 const {stdout}=await curl('curl.exe',['-sSL','--max-time','14','--connect-timeout','6','--proto','=https','--max-redirs','4','--max-filesize','4500000','-w','\n%{http_code} %{url_effective}',encodeURI(v.url)],{maxBuffer:5e6})
 const last=stdout.slice(stdout.lastIndexOf('\n')+1);r.http=Number(last.slice(0,3));const url=last.slice(4)
 r.title=decode(stdout.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'').slice(0,150)
 if(r.http===200)for(const m of stdout.matchAll(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
 const text=decode(m[2]);if(!text||text.length>155||!/hourly|earnings|employment|labou?r|wages?|salaire|emploi|salarial|salario|trabaj|verdienst|løn|lohn|arbeid|emploi|salári|عمل|الأجور|заработ|труда|travail|rendimentos|işgücü|pracy|wynagrodzen|賃金|工资|plać|mzdy|incomes?/i.test(text))continue
 try{const dest=new URL(m[1],url);if(dest.protocol==='https:'&&dest.host===new URL(url).host&&!r.links.some(l=>l.url===dest.href))r.links.push({text,url:dest.href})}catch{}
 if(r.links.length===8)break
 }
 }catch(e){r.http=0}
 result[id]=r;fs.writeFileSync(file,JSON.stringify(result,null,2))
}
Promise.all(Array.from({length:9},async()=>{while(todo.length)await inspect(todo.shift())})).then(()=>console.log(Object.keys(result).length))
