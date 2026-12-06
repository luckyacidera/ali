import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=ts.transpile(fs.readFileSync(new URL('../src/credential-themes.ts',import.meta.url),'utf8'),{module:ts.ModuleKind.ESNext});
const {CARD_THEMES,cardTheme}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const services=["Facebook", "Messenger", "Instagram", "Threads", "TikTok", "X", "Discord", "Reddit", "LinkedIn", "Pinterest", "Telegram", "WhatsApp", "Google", "Gmail", "Microsoft", "Outlook", "Apple", "Yahoo", "Proton Mail", "Notion", "Trello", "Asana", "Slack", "Zoom", "Microsoft Teams", "Google Drive", "Dropbox", "Canva", "Figma", "Adobe", "Behance", "Dribbble", "ChatGPT", "Claude", "Gemini", "Perplexity", "DeepSeek", "GitHub", "GitLab", "Stack Overflow", "Vercel", "Netlify", "Cloudflare", "Supabase", "DigitalOcean", "YouTube", "Spotify", "Netflix", "Disney+", "Prime Video", "Twitch", "SoundCloud", "Steam", "Epic Games", "Riot Games", "Roblox", "Battle.net", "PlayStation", "Xbox", "Shopee", "Lazada", "Amazon", "eBay", "AliExpress", "Zalora", "PayPal", "GCash", "Maya", "Wise", "Payoneer", "Grab", "foodpanda", "Airbnb", "Agoda", "Booking.com", "Udemy", "Coursera", "Duolingo", "Khan Academy", "Quizlet"];
assert.equal(CARD_THEMES.length,92);
assert.equal(new Set(CARD_THEMES.map(theme=>theme.id)).size,CARD_THEMES.length);
for(const name of [...services,'Default','Silver','Bronze','Diamond','Gold','Platinum','Rainbow gradient'])assert.ok(CARD_THEMES.some(theme=>theme.name===name),name+' is missing');
assert.equal(cardTheme('unknown').id,'default');
assert.equal(cardTheme('twitter').name,'X');
const luminance=hex=>{const values=hex.replace('#','').match(/../g).map(value=>parseInt(value,16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);return values[0]*.2126+values[1]*.7152+values[2]*.0722;};
for(const theme of CARD_THEMES){const ink=luminance(theme.ink);for(const stop of theme.background.match(/#[0-9a-f]{6}/gi)||[]){const bg=luminance(stop),ratio=(Math.max(ink,bg)+.05)/(Math.min(ink,bg)+.05);assert.ok(ratio>=4.5,`${theme.name} contrast ${ratio}`);}}
console.log('PASS all 80 services, seven new material/default options, unique IDs, legacy fallback and readable color stops.');
