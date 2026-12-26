// Serveur du jeu : comptes, salles (10 joueurs), chat, PvP. Lancer : node server.js
const http=require('http'),fs=require('fs'),crypto=require('crypto');
let users={};try{users=JSON.parse(fs.readFileSync('comptes.json'))}catch(e){}
const rooms={},sessions={},rnd=n=>crypto.randomBytes(n).toString('hex');
const store=()=>fs.writeFileSync('comptes.json',JSON.stringify(users));
const hash=(p,s)=>crypto.scryptSync(p,s,32).toString('hex');
function handle(path,d){
 if(path=='/register'||path=='/login'){const n=String(d.name||'').trim().toLowerCase().slice(0,20),p=String(d.pass||'');
  if(!n||p.length<6)return{error:'Nom requis et mot de passe de 6 caractères minimum'};
  const key='u:'+n;
  if(path=='/register'){if(users[key])return{error:'Nom déjà pris'};const s=rnd(16);users[key]={s,h:hash(p,s),save:null};store()}
  const u=users[key];if(!u||u.h!==hash(p,u.s))return{error:'Identifiants incorrects'};
  const token=rnd(16);sessions[token]=key;return{token,save:u.save}}
 if(path=='/save'){const u=users[sessions[d.token]];if(!u)return{error:'Reconnecte-toi'};u.save=d.save;store();return{ok:1}}
 if(path=='/create'||path=='/join'){const code=path=='/create'?rnd(3).toUpperCase():String(d.code||'').toUpperCase();
  if(path=='/create')rooms[code]={p:{},chat:[],n:0};const r=rooms[code];if(!r)return{error:'Salle introuvable'};
  if(Object.keys(r.p).length>=10)return{error:'Salle pleine (10 joueurs)'};
  const id=rnd(8);r.p[id]={pub:rnd(4),name:String(d.name||'Soldat').slice(0,20),x:0,y:0,z:0,ry:0,pvp:false,dmg:0,seen:Date.now(),last:0};return{code,id}}
 if(path=='/sync'){const r=rooms[d.code],me=r&&r.p[d.id];if(!me)return{error:'Déconnecté de la salle'};
  const now=Date.now();Object.assign(me,{x:+d.x||0,y:+d.y||0,z:+d.z||0,ry:+d.ry||0,pvp:!!d.pvp,seen:now});
  if(d.msg){r.chat.push({n:++r.n,t:me.name+' : '+String(d.msg).slice(0,120)});r.chat=r.chat.slice(-20)}
  if(d.hit&&me.pvp&&now-me.last>600){const o=Object.values(r.p).find(o=>o.pub===d.hit);
   if(o&&o.pvp&&Math.hypot(o.x-me.x,o.y-me.y,o.z-me.z)<6){o.dmg+=20;me.last=now}}
  for(const[k,o]of Object.entries(r.p))if(now-o.seen>10000)delete r.p[k];
  const dmg=me.dmg;me.dmg=0;
  return{dmg,chat:r.chat,players:Object.values(r.p).filter(o=>o!==me).map(o=>({pub:o.pub,name:o.name,x:o.x,y:o.y,z:o.z,ry:o.ry,pvp:o.pvp}))}}
 return{error:'Inconnu'}}
http.createServer((q,res)=>{res.setHeader('Access-Control-Allow-Origin','*');let b='';
 q.on('data',c=>{b+=c;if(b.length>1e5)q.destroy()});
 q.on('end',()=>{let out;try{out=q.method=='POST'?handle(q.url,JSON.parse(b)):{ok:'Serveur en ligne'}}catch(e){out={error:'Requête invalide'}}res.end(JSON.stringify(out))})
}).listen(process.env.PORT||3000);
