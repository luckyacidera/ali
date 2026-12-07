export const CLOCK_LOCATIONS=`Manila|Philippines|Asia/Manila
Tokyo|Japan|Asia/Tokyo
Seoul|South Korea|Asia/Seoul
Beijing|China|Asia/Shanghai
Hong Kong|Hong Kong|Asia/Hong_Kong
Taipei|Taiwan|Asia/Taipei
Singapore|Singapore|Asia/Singapore
Kuala Lumpur|Malaysia|Asia/Kuala_Lumpur
Bangkok|Thailand|Asia/Bangkok
Jakarta|Indonesia|Asia/Jakarta
Ho Chi Minh City|Vietnam|Asia/Ho_Chi_Minh
Dubai|UAE|Asia/Dubai
Riyadh|Saudi Arabia|Asia/Riyadh
Kolkata|India|Asia/Kolkata
Kathmandu|Nepal|Asia/Kathmandu
Karachi|Pakistan|Asia/Karachi
Dhaka|Bangladesh|Asia/Dhaka
London|United Kingdom|Europe/London
Paris|France|Europe/Paris
Berlin|Germany|Europe/Berlin
Rome|Italy|Europe/Rome
Madrid|Spain|Europe/Madrid
Amsterdam|Netherlands|Europe/Amsterdam
Zurich|Switzerland|Europe/Zurich
Stockholm|Sweden|Europe/Stockholm
Athens|Greece|Europe/Athens
Helsinki|Finland|Europe/Helsinki
Istanbul|Türkiye|Europe/Istanbul
Moscow|Russia|Europe/Moscow
New York|USA|America/New_York
Los Angeles|USA|America/Los_Angeles
Chicago|USA|America/Chicago
Denver|USA|America/Denver
San Francisco|USA|America/Los_Angeles
Seattle|USA|America/Los_Angeles
Miami|USA|America/New_York
Honolulu|USA|Pacific/Honolulu
Anchorage|USA|America/Anchorage
Toronto|Canada|America/Toronto
Vancouver|Canada|America/Vancouver
Mexico City|Mexico|America/Mexico_City
São Paulo|Brazil|America/Sao_Paulo
Buenos Aires|Argentina|America/Argentina/Buenos_Aires
Bogotá|Colombia|America/Bogota
Lima|Peru|America/Lima
Sydney|Australia|Australia/Sydney
Melbourne|Australia|Australia/Melbourne
Brisbane|Australia|Australia/Brisbane
Perth|Australia|Australia/Perth
Adelaide|Australia|Australia/Adelaide
Auckland|New Zealand|Pacific/Auckland
Wellington|New Zealand|Pacific/Auckland
Cairo|Egypt|Africa/Cairo
Johannesburg|South Africa|Africa/Johannesburg
Nairobi|Kenya|Africa/Nairobi
Lagos|Nigeria|Africa/Lagos
Casablanca|Morocco|Africa/Casablanca
Reykjavík|Iceland|Atlantic/Reykjavik`.split('\n').map(row=>{const [city,country,zone]=row.split('|');return {city,country,zone};});
export interface SavedClock{id:string;zone:string;city:string;name?:string;style?:'digital'|'analog'}
export function clockOffset(date:Date,zone:string){const name=new Intl.DateTimeFormat('en',{timeZone:zone,timeZoneName:'longOffset'}).formatToParts(date).find(p=>p.type==='timeZoneName')?.value||'GMT';const match=name.match(/GMT([+-])(\d{2}):(\d{2})/);return match?(match[1]==='-'?-1:1)*(Number(match[2])*60+Number(match[3])):0;}
export function clockDifference(date:Date,zone:string,local:string){const minutes=clockOffset(date,zone)-clockOffset(date,local);if(!minutes)return 'Same as local';const absolute=Math.abs(minutes);return `${minutes>0?'+':'−'}${Math.floor(absolute/60)}h${absolute%60?` ${absolute%60}m`:''} from local`;}
export function normalizeClocks(value:(string|SavedClock)[]|undefined,local:string):SavedClock[]{return (value||[local]).map((item,index)=>typeof item==='string'?{id:`legacy-${index}-${item}`,zone:item,city:CLOCK_LOCATIONS.find(l=>l.zone===item)?.city||item.split('/').pop()!.replaceAll('_',' ')}:item).filter(clock=>{try{new Intl.DateTimeFormat('en',{timeZone:clock.zone});return true;}catch{return false;}});}
