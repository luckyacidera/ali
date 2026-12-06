import type {CSSProperties} from 'react';
export type CredentialTheme={id:string;name:string;family:string;background:string;ink:string;lines:string;mark:string};
export const CARD_THEMES:CredentialTheme[]=[
  {
    "id": "default",
    "name": "Default",
    "family": "Classic",
    "background": "linear-gradient(125deg,#2c333b,#424c58)",
    "ink": "#f5f7fa",
    "lines": "#c2cdd9",
    "mark": "ALI"
  },
  {
    "id": "silver",
    "name": "Silver",
    "family": "Metal",
    "background": "linear-gradient(120deg,#bcc5ce,#f0f3f6 42%,#abb7c4 74%,#d3dce5)",
    "ink": "#22303e",
    "lines": "#5d7184",
    "mark": "Ag"
  },
  {
    "id": "bronze",
    "name": "Bronze",
    "family": "Metal",
    "background": "linear-gradient(120deg,#bc8b65,#e4b48c 42%,#b98a65 75%,#c99970)",
    "ink": "#180e07",
    "lines": "#69482f",
    "mark": "BR"
  },
  {
    "id": "diamond",
    "name": "Diamond",
    "family": "Metal",
    "background": "linear-gradient(125deg,#c5e2ef,#f4faff 35%,#bfd5f0 68%,#ded2ef)",
    "ink": "#23344e",
    "lines": "#7386a6",
    "mark": "◇"
  },
  {
    "id": "gold",
    "name": "Gold",
    "family": "Metal",
    "background": "linear-gradient(120deg,#c4a05c,#f2dfa0 42%,#c9a45d 74%,#e8cd8d)",
    "ink": "#3b301b",
    "lines": "#796337",
    "mark": "Au"
  },
  {
    "id": "platinum",
    "name": "Platinum",
    "family": "Metal",
    "background": "linear-gradient(125deg,#8c9aa6,#dce4e9 42%,#a5b2bd 75%,#cbd6dc)",
    "ink": "#22303c",
    "lines": "#5c6f80",
    "mark": "Pt"
  },
  {
    "id": "rainbow",
    "name": "Rainbow gradient",
    "family": "Abstract",
    "background": "linear-gradient(115deg,#66336f,#9b3754 20%,#80531f 40%,#216a58 60%,#1e4e89 80%,#52357d)",
    "ink": "#fff8ff",
    "lines": "#f4ddff",
    "mark": "ALI"
  },
  {
    "id": "abstract-ocean",
    "name": "Ocean",
    "family": "Abstract",
    "background": "linear-gradient(120deg,#053c4e,#05788c)",
    "ink": "#f5ffff",
    "lines": "#81e4e9",
    "mark": ""
  },
  {
    "id": "abstract-violet",
    "name": "Violet",
    "family": "Abstract",
    "background": "linear-gradient(125deg,#2e205e,#753d86)",
    "ink": "#fff5ff",
    "lines": "#c3a5ff",
    "mark": ""
  },
  {
    "id": "abstract-sunset",
    "name": "Sunset",
    "family": "Abstract",
    "background": "linear-gradient(125deg,#692733,#b24430)",
    "ink": "#fff9ef",
    "lines": "#ffca80",
    "mark": ""
  },
  {
    "id": "barcelona",
    "name": "Barcelona",
    "family": "Football",
    "background": "repeating-linear-gradient(90deg,#162a5c 0 54px,#78233c 54px 108px)",
    "ink": "#fff6da",
    "lines": "#ddba65",
    "mark": "FCB"
  },
  {
    "id": "soccer",
    "name": "Matchday",
    "family": "Football",
    "background": "linear-gradient(120deg,#123a2c,#246344)",
    "ink": "#f4fff6",
    "lines": "#b9e8c8",
    "mark": ""
  },
  {
    "id": "facebook",
    "name": "Facebook",
    "family": "Social",
    "background": "linear-gradient(125deg,#123b85,#0866c8)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "f"
  },
  {
    "id": "messenger",
    "name": "Messenger",
    "family": "Social",
    "background": "linear-gradient(125deg,#30318c,#8a267c)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Messenger"
  },
  {
    "id": "instagram",
    "name": "Instagram",
    "family": "Social",
    "background": "linear-gradient(125deg,#57327e,#a23b52)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "ig"
  },
  {
    "id": "threads",
    "name": "Threads",
    "family": "Social",
    "background": "linear-gradient(125deg,#171719,#37353b)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Threads"
  },
  {
    "id": "tiktok",
    "name": "TikTok",
    "family": "Social",
    "background": "linear-gradient(125deg,#0d252b,#56303f)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "TikTok"
  },
  {
    "id": "twitter",
    "name": "X",
    "family": "Social",
    "background": "linear-gradient(125deg,#101215,#363b42)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "X"
  },
  {
    "id": "discord",
    "name": "Discord",
    "family": "Social",
    "background": "linear-gradient(125deg,#343987,#5553a1)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Discord"
  },
  {
    "id": "reddit",
    "name": "Reddit",
    "family": "Social",
    "background": "linear-gradient(125deg,#75271c,#b74220)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Reddit"
  },
  {
    "id": "linkedin",
    "name": "LinkedIn",
    "family": "Social",
    "background": "linear-gradient(125deg,#12395a,#0b6394)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "LinkedIn"
  },
  {
    "id": "pinterest",
    "name": "Pinterest",
    "family": "Social",
    "background": "linear-gradient(125deg,#63202c,#a6293d)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Pinterest"
  },
  {
    "id": "telegram",
    "name": "Telegram",
    "family": "Social",
    "background": "linear-gradient(125deg,#153e5a,#146c95)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Telegram"
  },
  {
    "id": "whatsapp",
    "name": "WhatsApp",
    "family": "Social",
    "background": "linear-gradient(125deg,#123e34,#1c7250)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "WhatsApp"
  },
  {
    "id": "google",
    "name": "Google",
    "family": "Accounts",
    "background": "linear-gradient(125deg,#233f78,#2e6967)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Google"
  },
  {
    "id": "gmail",
    "name": "Gmail",
    "family": "Accounts",
    "background": "linear-gradient(125deg,#642e31,#93454a)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Gmail"
  },
  {
    "id": "microsoft",
    "name": "Microsoft",
    "family": "Accounts",
    "background": "linear-gradient(125deg,#253e60,#315c77)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Microsoft"
  },
  {
    "id": "outlook",
    "name": "Outlook",
    "family": "Accounts",
    "background": "linear-gradient(125deg,#123b66,#136da5)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Outlook"
  },
  {
    "id": "apple",
    "name": "Apple",
    "family": "Accounts",
    "background": "linear-gradient(125deg,#24272d,#51565f)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Apple"
  },
  {
    "id": "yahoo",
    "name": "Yahoo",
    "family": "Accounts",
    "background": "linear-gradient(125deg,#3c1c73,#6a339e)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Yahoo"
  },
  {
    "id": "proton-mail",
    "name": "Proton Mail",
    "family": "Accounts",
    "background": "linear-gradient(125deg,#3c285e,#665191)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Proton"
  },
  {
    "id": "notion",
    "name": "Notion",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#191d23,#3f454c)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Notion"
  },
  {
    "id": "trello",
    "name": "Trello",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#15386a,#246bad)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Trello"
  },
  {
    "id": "asana",
    "name": "Asana",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#613445,#a34a58)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Asana"
  },
  {
    "id": "slack",
    "name": "Slack",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#3a2147,#624162)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Slack"
  },
  {
    "id": "zoom",
    "name": "Zoom",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#173d7b,#2d64b1)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Zoom"
  },
  {
    "id": "microsoft-teams",
    "name": "Microsoft Teams",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#343062,#5d5597)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Teams"
  },
  {
    "id": "google-drive",
    "name": "Google Drive",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#194a4b,#355e80)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Drive"
  },
  {
    "id": "dropbox",
    "name": "Dropbox",
    "family": "Productivity",
    "background": "linear-gradient(125deg,#123a78,#2466b0)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Dropbox"
  },
  {
    "id": "canva",
    "name": "Canva",
    "family": "Design",
    "background": "linear-gradient(125deg,#12535d,#6e3f8f)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Canva"
  },
  {
    "id": "figma",
    "name": "Figma",
    "family": "Design",
    "background": "linear-gradient(125deg,#5a3659,#385b6d)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Figma"
  },
  {
    "id": "adobe",
    "name": "Adobe",
    "family": "Design",
    "background": "linear-gradient(125deg,#631f2c,#a32c3c)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Adobe"
  },
  {
    "id": "behance",
    "name": "Behance",
    "family": "Design",
    "background": "linear-gradient(125deg,#163783,#225bba)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Behance"
  },
  {
    "id": "dribbble",
    "name": "Dribbble",
    "family": "Design",
    "background": "linear-gradient(125deg,#642b4b,#9a4268)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Dribbble"
  },
  {
    "id": "chatgpt",
    "name": "ChatGPT",
    "family": "AI",
    "background": "linear-gradient(125deg,#1d3e3c,#38685d)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "ChatGPT"
  },
  {
    "id": "claude",
    "name": "Claude",
    "family": "AI",
    "background": "linear-gradient(125deg,#633d30,#94684f)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Claude"
  },
  {
    "id": "gemini",
    "name": "Gemini",
    "family": "AI",
    "background": "linear-gradient(125deg,#2b3d83,#764e8c)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Gemini"
  },
  {
    "id": "perplexity",
    "name": "Perplexity",
    "family": "AI",
    "background": "linear-gradient(125deg,#17444b,#3f7376)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Perplexity"
  },
  {
    "id": "deepseek",
    "name": "DeepSeek",
    "family": "AI",
    "background": "linear-gradient(125deg,#173d80,#366fb0)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "DeepSeek"
  },
  {
    "id": "github",
    "name": "GitHub",
    "family": "Developer",
    "background": "linear-gradient(125deg,#15252e,#233d46)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "git"
  },
  {
    "id": "gitlab",
    "name": "GitLab",
    "family": "Developer",
    "background": "linear-gradient(125deg,#57304c,#9c4b32)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "GitLab"
  },
  {
    "id": "stack-overflow",
    "name": "Stack Overflow",
    "family": "Developer",
    "background": "linear-gradient(125deg,#51341f,#8b5427)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Stack"
  },
  {
    "id": "vercel",
    "name": "Vercel",
    "family": "Developer",
    "background": "linear-gradient(125deg,#121417,#34383e)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Vercel"
  },
  {
    "id": "netlify",
    "name": "Netlify",
    "family": "Developer",
    "background": "linear-gradient(125deg,#123b40,#226768)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Netlify"
  },
  {
    "id": "cloudflare",
    "name": "Cloudflare",
    "family": "Developer",
    "background": "linear-gradient(125deg,#61361f,#995e25)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Cloudflare"
  },
  {
    "id": "supabase",
    "name": "Supabase",
    "family": "Developer",
    "background": "linear-gradient(125deg,#123a30,#23694e)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Supabase"
  },
  {
    "id": "digitalocean",
    "name": "DigitalOcean",
    "family": "Developer",
    "background": "linear-gradient(125deg,#14365b,#1a62a0)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "DO"
  },
  {
    "id": "youtube",
    "name": "YouTube",
    "family": "Entertainment",
    "background": "linear-gradient(125deg,#621e2b,#a32638)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "YouTube"
  },
  {
    "id": "spotify",
    "name": "Spotify",
    "family": "Entertainment",
    "background": "linear-gradient(125deg,#103b2a,#216c3c)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Spotify"
  },
  {
    "id": "netflix",
    "name": "Netflix",
    "family": "Entertainment",
    "background": "linear-gradient(125deg,#201215,#6d1d27)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Netflix"
  },
  {
    "id": "disney-plus",
    "name": "Disney+",
    "family": "Entertainment",
    "background": "linear-gradient(125deg,#131e4b,#273d77)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Disney+"
  },
  {
    "id": "prime-video",
    "name": "Prime Video",
    "family": "Entertainment",
    "background": "linear-gradient(125deg,#173752,#1c658b)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Prime"
  },
  {
    "id": "twitch",
    "name": "Twitch",
    "family": "Entertainment",
    "background": "linear-gradient(125deg,#36205e,#624398)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Twitch"
  },
  {
    "id": "soundcloud",
    "name": "SoundCloud",
    "family": "Entertainment",
    "background": "linear-gradient(125deg,#62311b,#a05823)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "SoundCloud"
  },
  {
    "id": "steam",
    "name": "Steam",
    "family": "Gaming",
    "background": "linear-gradient(125deg,#122737,#244d66)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Steam"
  },
  {
    "id": "epic-games",
    "name": "Epic Games",
    "family": "Gaming",
    "background": "linear-gradient(125deg,#191b23,#414551)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Epic Games"
  },
  {
    "id": "riot-games",
    "name": "Riot Games",
    "family": "Gaming",
    "background": "linear-gradient(125deg,#51212d,#8c2d3f)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Riot Games"
  },
  {
    "id": "roblox",
    "name": "Roblox",
    "family": "Gaming",
    "background": "linear-gradient(125deg,#222a37,#48566c)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Roblox"
  },
  {
    "id": "battle-net",
    "name": "Battle.net",
    "family": "Gaming",
    "background": "linear-gradient(125deg,#153753,#24658e)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Battle.net"
  },
  {
    "id": "playstation",
    "name": "PlayStation",
    "family": "Gaming",
    "background": "linear-gradient(125deg,#152858,#244a95)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "PlayStation"
  },
  {
    "id": "xbox",
    "name": "Xbox",
    "family": "Gaming",
    "background": "linear-gradient(125deg,#1a3d24,#327438)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Xbox"
  },
  {
    "id": "shopee",
    "name": "Shopee",
    "family": "Shopping",
    "background": "linear-gradient(125deg,#73351e,#a9522d)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Shopee"
  },
  {
    "id": "lazada",
    "name": "Lazada",
    "family": "Shopping",
    "background": "linear-gradient(125deg,#32226d,#8b3a73)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Lazada"
  },
  {
    "id": "amazon",
    "name": "Amazon",
    "family": "Shopping",
    "background": "linear-gradient(125deg,#223143,#705631)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Amazon"
  },
  {
    "id": "ebay",
    "name": "eBay",
    "family": "Shopping",
    "background": "linear-gradient(125deg,#254262,#4a5a6b)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "eBay"
  },
  {
    "id": "aliexpress",
    "name": "AliExpress",
    "family": "Shopping",
    "background": "linear-gradient(125deg,#6f2930,#a74437)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "AliExpress"
  },
  {
    "id": "zalora",
    "name": "Zalora",
    "family": "Shopping",
    "background": "linear-gradient(125deg,#28252e,#54505e)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Zalora"
  },
  {
    "id": "paypal",
    "name": "PayPal",
    "family": "Money",
    "background": "linear-gradient(125deg,#122d66,#275b92)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "PayPal"
  },
  {
    "id": "gcash",
    "name": "GCash",
    "family": "Money",
    "background": "linear-gradient(125deg,#153b80,#246bb1)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "GCash"
  },
  {
    "id": "maya",
    "name": "Maya",
    "family": "Money",
    "background": "linear-gradient(125deg,#b9ef6e,#63cf95)",
    "ink": "#102c23",
    "lines": "#1b6850",
    "mark": "maya"
  },
  {
    "id": "wise",
    "name": "Wise",
    "family": "Money",
    "background": "linear-gradient(125deg,#233d21,#4b6e36)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Wise"
  },
  {
    "id": "payoneer",
    "name": "Payoneer",
    "family": "Money",
    "background": "linear-gradient(125deg,#6a3824,#a16331)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Payoneer"
  },
  {
    "id": "grab",
    "name": "Grab",
    "family": "Travel",
    "background": "linear-gradient(125deg,#133f2c,#217642)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Grab"
  },
  {
    "id": "foodpanda",
    "name": "foodpanda",
    "family": "Travel",
    "background": "linear-gradient(125deg,#642146,#9d326c)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "foodpanda"
  },
  {
    "id": "airbnb",
    "name": "Airbnb",
    "family": "Travel",
    "background": "linear-gradient(125deg,#78323d,#a94f52)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Airbnb"
  },
  {
    "id": "agoda",
    "name": "Agoda",
    "family": "Travel",
    "background": "linear-gradient(125deg,#344c71,#68557b)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Agoda"
  },
  {
    "id": "booking-com",
    "name": "Booking.com",
    "family": "Travel",
    "background": "linear-gradient(125deg,#102e60,#1a568f)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Booking"
  },
  {
    "id": "udemy",
    "name": "Udemy",
    "family": "Learning",
    "background": "linear-gradient(125deg,#402763,#7549a1)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Udemy"
  },
  {
    "id": "coursera",
    "name": "Coursera",
    "family": "Learning",
    "background": "linear-gradient(125deg,#183a76,#275fa1)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Coursera"
  },
  {
    "id": "duolingo",
    "name": "Duolingo",
    "family": "Learning",
    "background": "linear-gradient(125deg,#234125,#4e7629)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Duolingo"
  },
  {
    "id": "khan-academy",
    "name": "Khan Academy",
    "family": "Learning",
    "background": "linear-gradient(125deg,#17473e,#287c64)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Khan"
  },
  {
    "id": "quizlet",
    "name": "Quizlet",
    "family": "Learning",
    "background": "linear-gradient(125deg,#303d7e,#5266ad)",
    "ink": "#f8faff",
    "lines": "#cedef1",
    "mark": "Quizlet"
  }
];
export function cardTheme(value?:string){return CARD_THEMES.find(theme=>theme.id===value)||CARD_THEMES[0];}
export function themeStyle(theme:CredentialTheme):CSSProperties{return {'--card-bg':theme.background,'--card-ink':theme.ink,'--card-lines':theme.lines} as CSSProperties;}
