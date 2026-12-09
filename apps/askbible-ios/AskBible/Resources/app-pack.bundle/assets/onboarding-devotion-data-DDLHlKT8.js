import{j as r}from"./vendor-react-CCnUEGxr.js";import{S as s}from"./ShellMaterialCommunityIcon-Lib1tzWC.js";import{t as n}from"./shell-i18n-CV4BYwr4.js";const a={search:"magnify",book:"book-open-page-variant-outline",candle:"candle",leaf:"leaf",heart:"heart-outline",calendar:"calendar",question:"comment-question-outline",sprout:"sprout"};function m({icon:t}){return r.jsx(s,{name:a[t]??"circle-outline",size:20,color:"var(--ab-accent-ink)"})}const i=[{id:"quiet",title:"心里很满，想安静下来",description:`生活很吵，思绪很多，
想先慢下来。`,icon:"leaf"},{id:"encouragement",title:"有些疲惫，想被经文扶持",description:`不是需要很多道理，
只是需要一句神话语的提醒。`,icon:"heart"},{id:"start_reading",title:"想读经，但总是开始不了",description:`知道读经重要，
却常常被进度和压力挡住。`,icon:"calendar"},{id:"understand_bible",title:"有读圣经，但常常读不懂",description:`读了经文，
却不知道重点在哪里。`,icon:"question"},{id:"daily_closeness",title:"我只是想每天亲近神一点",description:`没有特别的问题，
只想每天有一点稳定的属灵陪伴。`,icon:"sprout"}],d=[{id:"quiet",title:"My mind is full, I need quiet",description:`Life feels noisy and crowded.
I want to slow down first.`,icon:"leaf"},{id:"encouragement",title:"I feel tired and need Scripture support",description:`I do not need more explanations,
just one reminder from God's Word.`,icon:"heart"},{id:"start_reading",title:"I want to read but cannot start",description:`I know reading Scripture matters,
but pressure and plans block me.`,icon:"calendar"},{id:"understand_bible",title:"I read but often do not understand",description:`I read the passage,
but I miss the main point.`,icon:"question"},{id:"daily_closeness",title:"I just want to stay close to God daily",description:`No special problem right now,
just steady spiritual companionship.`,icon:"sprout"}],o=[{id:"understand_over_amount",title:"读得懂，比读得多更重要",description:`借着经文支持与陪读引导，
我们陪你一起读懂圣经。`,icon:"search"},{id:"return_over_perfect_plan",title:`能回到神的话语，
比是否完成计划更重要`,description:`用音乐灵修安静心，再用经文支持继续走，
让你随时都能回来。`,icon:"book"},{id:"finish_over_start",title:"终点，比开始更重要",description:`加油，我们陪你前行。
音乐灵修 + 经文支持，我们一起同行。`,icon:"candle"}],c=[{id:"understand_over_amount",title:"Understanding matters more than volume",description:"With Scripture support and gentle guidance, we help you read the Bible with understanding.",icon:"search"},{id:"return_over_perfect_plan",title:"Returning to God's Word matters more than perfect completion",description:"Start with devotional music, then continue with Scripture support whenever you return.",icon:"book"},{id:"finish_over_start",title:"Following through matters more than starting",description:"Keep going. We are with you. Devotional music and Scripture support help you stay steady.",icon:"candle"}];function h(t){return t==="en"?d:t==="zh-TW"?i.map(e=>({...e,title:n(e.title),description:n(e.description)})):i}function f(t){return t==="en"?c:t==="zh-TW"?o.map(e=>({...e,title:n(e.title),description:n(e.description)})):o}export{m as D,h as a,f as g};
