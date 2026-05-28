// ── PWA: Service Worker + Install Prompt ───────────────────────────────────
var _vxDeferredPrompt = null;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('/sw.js').catch(function(err) {
      console.warn('SW register failed:', err);
    });
  });
}

window.addEventListener('beforeinstallprompt', function(e) {
  e.preventDefault();
  _vxDeferredPrompt = e;
  // Mostra a topbar assim que o browser confirma que pode instalar
  if (!localStorage.getItem('vx_install_dismissed')) {
    var tb = document.getElementById('install-topbar');
    if (tb) tb.style.display = 'flex';
  }
});

window.addEventListener('appinstalled', function() {
  _vxDeferredPrompt = null;
  var tb = document.getElementById('install-topbar');
  if (tb) tb.style.display = 'none';
  localStorage.setItem('vx_install_dismissed', '1');
});

// ── FIREBASE ───────────────────────────────────────────────────────────────
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import { getFirestore, collection, doc, addDoc, setDoc, deleteDoc, updateDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
 
const firebaseConfig = {
  apiKey:            "AIzaSyB5O2qPR7Nw6Tf1K8IQYiYcx296ol5TCWk",
  authDomain:        "vendex-rj.firebaseapp.com",
  projectId:         "vendex-rj",
  storageBucket:     "vendex-rj.firebasestorage.app",
  messagingSenderId: "111248593522",
  appId:             "1:111248593522:web:25a007ebce2f35a793e8eb"
};
const fbApp = initializeApp(firebaseConfig);
const auth  = getAuth(fbApp);
const db    = getFirestore(fbApp);
 
// ── STORE (memória – atualizado pelos listeners) ───────────────────────────
var S = { contacts: [], deals: [], alerts: [] };
var currentUser = null;
function col(name){ return collection(db,'users',currentUser.uid,name); }
function docRef(name,id){ return doc(db,'users',currentUser.uid,name,id); }
function persist(k){ /* no-op – Firestore cuida disso */ }
 
// ── CRUD FIREBASE ──────────────────────────────────────────────────────────
async function fbAdd(name,data){ return await addDoc(col(name),data); }
async function fbSet(name,id,data){ return await setDoc(docRef(name,id),data); }
async function fbUpdate(name,id,data){ return await updateDoc(docRef(name,id),data); }
async function fbDelete(name,id){ return await deleteDoc(docRef(name,id)); }
 
// ── LISTENERS REALTIME ─────────────────────────────────────────────────────
var _unsub=[];
function startListeners(){
  _unsub.forEach(function(u){u();});_unsub=[];
  _unsub.push(onSnapshot(col('contacts'),function(snap){
    S.contacts=snap.docs.map(function(d){return Object.assign({id:d.id},d.data());});
    if(curPage==='clientes')renderClients();
    renderInicio();updateBadges();
  }));
  _unsub.push(onSnapshot(col('deals'),function(snap){
    S.deals=snap.docs.map(function(d){return Object.assign({id:d.id},d.data());});
    if(curPage==='pipeline')renderPipeline();
    renderInicio();updateBadges();
  }));
  _unsub.push(onSnapshot(col('alerts'),function(snap){
    S.alerts=snap.docs.map(function(d){return Object.assign({id:d.id},d.data());});
    if(curPage==='alertas')renderAlerts();
    renderInicio();updateBadges();
  }));
}
function stopListeners(){_unsub.forEach(function(u){u();});_unsub=[];}
 
 
 
// ── HELPERS ────────────────────────────────────────────────────────────────
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function fmt(v){return 'R$ '+Number(v).toLocaleString('pt-BR',{minimumFractionDigits:0,maximumFractionDigits:0})}
function initials(n){return n.split(' ').slice(0,2).map(function(w){return w[0]}).join('').toUpperCase()}
function statusBadge(s){
  var m={'Cliente':'badge-green','Potencial':'badge-blue','Novo':'badge-amber','Inativo':'badge-gray'};
  return '<span class="badge '+(m[s]||'badge-gray')+'">'+esc(s)+'</span>';
}
function today(){return new Date().toISOString().slice(0,10)}
function todayMMDD(){var d=new Date();var m=String(d.getMonth()+1).padStart(2,'0');var day=String(d.getDate()).padStart(2,'0');return '--'+m+'-'+day}
function cleanPhone(p){return (p||'').replace(/\D/g,'')}
 
// ── TOAST ──────────────────────────────────────────────────────────────────
function toast(msg){
  var t=document.createElement('div');t.className='toast';t.textContent=msg;
  document.getElementById('toasts').appendChild(t);
  setTimeout(function(){t.classList.add('out');setTimeout(function(){t.remove()},300)},2400);
}
 
// ── NAV ────────────────────────────────────────────────────────────────────
var curPage='inicio';
var pageNames={inicio:'Início',clientes:'Clientes',pipeline:'Negócio',alertas:'Alertas',perfil:'Perfil'};
function goTo(page,el,navType,noHistory){
  document.querySelectorAll('.page').forEach(function(p){p.classList.remove('active')});
  document.getElementById('page-'+page).classList.add('active');
  // sync both navs
  document.querySelectorAll('.nav-item').forEach(function(n){n.classList.remove('active')});
  document.querySelectorAll('.sidebar-nav-item').forEach(function(n){n.classList.remove('active')});
  var mob=document.getElementById('nav-'+page);
  var sid=document.getElementById('snav-'+page);
  if(mob) mob.classList.add('active');
  if(sid) sid.classList.add('active');
  curPage=page;
  var dh=document.getElementById('desktop-header-title');
  if(dh) dh.textContent=pageNames[page]||page;
  if(page==='inicio') renderInicio();
  else if(page==='clientes') renderClients();
  else if(page==='pipeline') renderPipeline();
  else if(page==='alertas') renderAlerts();
  else if(page==='perfil') renderPerfil();
  if(!noHistory && page!=='inicio') history.pushState({vx:page},'',location.pathname+location.search);
}
 
// ── ADD MODAL ──────────────────────────────────────────────────────────────
function openNewClientModal(){
  document.getElementById('modal-title-text').textContent='Novo contato';
  document.getElementById('modal-body').innerHTML=clientFormHTML({})+saveBtn('saveClient(null)');
  document.getElementById('add-modal').classList.add('open');
}
function openNewDealModal(){
  document.getElementById('modal-title-text').textContent='Novo negócio';
  document.getElementById('modal-body').innerHTML=dealFormHTML({})+saveBtn('saveDealModal(null)');
  document.getElementById('add-modal').classList.add('open');
}
function closeAdd(){document.getElementById('add-modal').classList.remove('open')}
function saveBtn(fn){return '<button class="btn-full" style="margin-top:8px" onclick="'+fn+'">Salvar</button>'}
 
// ── CLIENT FORM ────────────────────────────────────────────────────────────
var clientFilter='';
function setClientFilter(f,el){
  clientFilter=f;
  document.querySelectorAll('#client-chips .chip').forEach(function(c){c.classList.remove('active')});
  el.classList.add('active');
  renderClients();
}
 
function clientFormHTML(c){
  var statusOpts=['Novo','Potencial'].map(function(s){return '<option'+(c.status===s?' selected':'')+'>'+s+'</option>'}).join('');
  var birthYear='';
  if(c.birthday&&!c.birthday.startsWith('--'))birthYear=c.birthday.slice(0,4);
  return '<label class="form-label">Nome *</label><input class="form-input" type="text" id="cf-name" value="'+esc(c.name||'')+'">'+
    '<label class="form-label">Status</label><select class="form-select" id="cf-status">'+statusOpts+'</select>'+
    '<label class="form-label">Telefone</label><input class="form-input" type="tel" id="cf-phone" value="'+esc(c.phone||'')+'">'+
    '<label class="form-label">E-mail</label><input class="form-input" type="email" id="cf-email" value="'+esc(c.email||'')+'">'+
    '<label class="form-label">Ano de nascimento</label><input class="form-input" type="number" id="cf-birthyear" placeholder="Ex: 1990" min="1900" max="'+new Date().getFullYear()+'" value="'+esc(birthYear)+'">'+
    '<label class="form-label">Observações</label><textarea class="form-input" id="cf-notes" rows="2">'+esc(c.notes||'')+'</textarea>';
}
 
async function saveClient(id){
  var name=document.getElementById('cf-name').value.trim();
  if(!name){toast('⚠️ Nome obrigatório');return}
  var byEl=document.getElementById('cf-birthyear');
  var bd=byEl&&byEl.value?byEl.value+'-01-01':'';
  var obj={
    name:name,company:'',
    status:document.getElementById('cf-status').value,
    phone:cleanPhone(document.getElementById('cf-phone').value.trim()),
    email:document.getElementById('cf-email').value.trim(),
    notes:document.getElementById('cf-notes').value.trim(),
    birthday:bd,
    lastContact:today(),
    totalBought:id?(S.contacts.find(function(x){return x.id===id})||{}).totalBought||0:0
  };
  try{
    if(id){await fbSet('contacts',id,obj);toast('Cliente atualizado!');}
    else{await fbAdd('contacts',obj);toast('Cliente criado!');}
  }catch(e){toast('❌ '+e.message);return;}
  closeAdd();closeSheet('contact-sheet');
}
async function deleteClient(id){
  if(!confirm('Excluir este cliente?'))return;
  try{await fbDelete('contacts',id);toast('Cliente excluído.');}
  catch(e){toast('❌ '+e.message);return;}
  closeSheet('contact-sheet');
}
 
function renderClients(){
  var q=(document.getElementById('client-search').value||'').toLowerCase();
  var list=S.contacts.filter(function(c){
    if(clientFilter&&c.status!==clientFilter)return false;
    if(q&&!(c.name.toLowerCase().includes(q)||(c.company||'').toLowerCase().includes(q)))return false;
    return true;
  });
  document.getElementById('cc-all').textContent=S.contacts.length;
  var el=document.getElementById('clients-list');
  if(!list.length){el.innerHTML='<div class="empty"><div class="empty-icon">👥</div><div class="empty-text">Nenhum cliente encontrado</div></div>';return}
  el.innerHTML=list.map(function(c){
    var phone=cleanPhone(c.phone)||'';
    return '<div class="contact-item" onclick="openContactSheet(\''+c.id+'\')">'+
      '<div class="avatar" style="background:'+avatarColor(c.name)+'">'+initials(c.name)+'</div>'+
      '<div style="flex:1;min-width:0"><div class="contact-name">'+esc(c.name)+'</div>'+
      '<div class="contact-sub">'+esc(phone||'—')+'</div></div>'+
      '<span class="contact-arrow">›</span></div>';
  }).join('');
}
 
function avatarColor(name){
  var colors=['#e8e2d8','#dce8e0','#e8dce0','#dce0e8','#e8e4dc'];
  var i=name.charCodeAt(0)%colors.length;return colors[i];
}
 
function openContactSheet(id){
  var c=S.contacts.find(function(x){return x.id===id});if(!c)return;
  var inner=document.getElementById('contact-sheet-inner');
  var phone=cleanPhone(c.phone)||'';
  var waLink=phone?'https://wa.me/55'+phone:'';
  var emailLink=c.email?'mailto:'+c.email:'';
  inner.innerHTML='<div class="sheet-handle"></div>'+
    '<div class="sheet-avatar" style="background:'+avatarColor(c.name)+'">'+initials(c.name)+'</div>'+
    '<div class="sheet-name">'+esc(c.name)+'</div>'+
    '<div class="sheet-company">'+esc(c.company||'—')+'</div>'+
    statusBadge(c.status)+
    '<div style="margin-top:16px">'+
    (phone?'<div class="detail-row" onclick="window.open(\''+waLink+'\',\'_blank\')"><div class="detail-icon">📞</div><div><div class="detail-label">Telefone (WhatsApp)</div><div class="detail-val">'+esc(c.phone||phone)+'</div></div></div>':'<div class="detail-row no-action"><div class="detail-icon">📞</div><div><div class="detail-label">Telefone</div><div class="detail-val plain">—</div></div></div>')+
    (c.email?'<div class="detail-row" onclick="window.open(\''+emailLink+'\')"><div class="detail-icon">✉️</div><div><div class="detail-label">E-mail</div><div class="detail-val">'+esc(c.email)+'</div></div></div>':'<div class="detail-row no-action"><div class="detail-icon">✉️</div><div><div class="detail-label">E-mail</div><div class="detail-val plain">—</div></div></div>')+
    detailRow('💰','Total comprado',c.totalBought?fmt(c.totalBought):'Nenhum',true)+
    (c.notes?detailRow('📝','Obs.',c.notes,true):'')+
    '</div>'+
    '<div class="sheet-actions">'+
      '<button class="sheet-btn" onclick="editClientSheet(\''+id+'\')">Editar</button>'+
      '<button class="sheet-btn danger" onclick="deleteClient(\''+id+'\')">Excluir</button>'+
    '</div>';
  document.getElementById('contact-sheet').classList.add('open');
}
 
function editClientSheet(id){
  var c=S.contacts.find(function(x){return x.id===id});if(!c)return;
  closeSheet('contact-sheet');
  document.getElementById('modal-title-text').textContent='Editar cliente';
  document.getElementById('modal-body').innerHTML=clientFormHTML(c)+saveBtn('saveClient(\''+id+'\')');
  document.getElementById('add-modal').classList.add('open');
}
 
function detailRow(icon,label,val,plain){
  return '<div class="detail-row no-action"><div class="detail-icon">'+icon+'</div>'+
    '<div><div class="detail-label">'+esc(label)+'</div><div class="detail-val'+(plain?' plain':'')+'">'+esc(val)+'</div></div></div>';
}
 
function closeSheet(id){document.getElementById(id).classList.remove('open')}
 
// ── DEAL FORM ──────────────────────────────────────────────────────────────
var STAGES=['Lead','Proposta','Negociação','Fechado','Perdido'];
var STAGE_COLORS={Lead:'#1560a8',Proposta:'#b86b00',Negociação:'#7c3aed',Fechado:'#1a8c5a',Perdido:'#e03030'};
function stageColor(s){return STAGE_COLORS[s]||'#a09890'}
 
var selectedDateOption='hoje';
function selectDateOption(val){
  selectedDateOption=val;
  document.querySelectorAll('.date-option-btn').forEach(function(b){b.classList.remove('selected')});
  var btn=document.getElementById('date-opt-'+val);
  if(btn) btn.classList.add('selected');
}
 
function dealFormHTML(d){
  var clientOpts='<option value="">— Selecione —</option>'+S.contacts.map(function(c){return '<option'+(d.client===c.name?' selected':'')+'>'+esc(c.name)+'</option>'}).join('');
  selectedDateOption=d.closeDate||'hoje';
  return '<label class="form-label">Título *</label><input class="form-input" type="text" id="df-title" value="'+esc(d.title||'')+'">'+
    '<label class="form-label">Valor (R$)</label><input class="form-input" type="number" id="df-value" value="'+(d.value||'')+'">'+
    '<label class="form-label">Cliente</label>'+
    '<input class="form-input" type="text" id="df-client-text" list="df-client-list" value="'+esc(d.client||'')+'" placeholder="Digite ou selecione um cliente">'+
    '<datalist id="df-client-list">'+S.contacts.map(function(c){return '<option value="'+esc(c.name)+'">'}).join('')+'</datalist>'+
    '<label class="form-label">Data da venda</label>'+
    '<div class="date-option-row">'+
      '<button type="button" id="date-opt-hoje" class="date-option-btn'+(selectedDateOption==='hoje'?' selected':'')+'" onclick="selectDateOption(\'hoje\')">Hoje</button>'+
      '<button type="button" id="date-opt-amanhã" class="date-option-btn'+(selectedDateOption==='amanhã'?' selected':'')+'" onclick="selectDateOption(\'amanhã\')">Amanhã</button>'+
    '</div>';
}
 
async function saveDealModal(id){
  var title=document.getElementById('df-title').value.trim();
  if(!title){toast('⚠️ Título obrigatório');return}
  var val=parseFloat(document.getElementById('df-value').value)||0;
  var clientVal=document.getElementById('df-client-text').value.trim();
  var obj={title:title,value:val,stage:id?(S.deals.find(function(x){return x.id===id})||{}).stage||'Lead':'Lead',client:clientVal,closeDate:selectedDateOption};
  try{
    if(id){await fbSet('deals',id,obj);toast('Negócio atualizado!');}
    else{await fbAdd('deals',obj);toast('Negócio criado!');}
  }catch(e){toast('❌ '+e.message);return;}
  closeAdd();
}
async function deleteDeal(id){
  if(!confirm('Excluir?'))return;
  try{await fbDelete('deals',id);toast('Excluído.');}
  catch(e){toast('❌ '+e.message);}
}
 
// ── PIPELINE / NEGÓCIO ─────────────────────────────────────────────────────
function renderPipeline(){
  var total=S.deals.reduce(function(a,d){return a+d.value},0);
  var open=S.deals.filter(function(d){return d.stage!=='Fechado'&&d.stage!=='Perdido'}).reduce(function(a,d){return a+d.value},0);
  document.getElementById('pipeline-summary').innerHTML=
    '<div class="mini-stat-row">'+
    '<div class="mini-stat"><div class="mini-stat-label">Em aberto</div><div class="mini-stat-value" style="color:#7c3aed">'+fmt(open)+'</div><div class="mini-stat-note">'+S.deals.filter(function(d){return d.stage!=='Fechado'&&d.stage!=='Perdido'}).length+' negócios</div></div>'+
    '<div class="mini-stat"><div class="mini-stat-label">Total ganho</div><div class="mini-stat-value" style="color:var(--green)">'+fmt(S.deals.filter(function(d){return d.stage==='Fechado'}).reduce(function(a,d){return a+d.value},0))+'</div><div class="mini-stat-note">'+S.deals.filter(function(d){return d.stage==='Fechado'}).length+' fechados</div></div>'+
    '</div>';
  var board=document.getElementById('pipeline-board');
  board.innerHTML=STAGES.map(function(stage){
    var cards=S.deals.filter(function(d){return d.stage===stage});
    var stageTotal=cards.reduce(function(a,d){return a+d.value},0);
    var pct=total>0?Math.round(stageTotal/total*100):0;
    return '<div class="pipeline-stage">'+
      '<div class="stage-header"><span class="stage-name">'+stage+'</span><span class="stage-total">'+fmt(stageTotal)+'</span></div>'+
      '<div class="stage-bar"><div class="stage-bar-fill" style="width:'+pct+'%;background:'+stageColor(stage)+'"></div></div>'+
      cards.map(function(d){
        return '<div class="deal-item" onclick="editDealSheet(\''+d.id+'\')">'+
          '<div class="deal-indicator" style="background:'+stageColor(d.stage)+'"></div>'+
          '<div style="flex:1;min-width:0"><div class="deal-title">'+esc(d.title)+'</div><div class="deal-client">'+esc(d.client||'—')+'</div></div>'+
          '<div style="text-align:right"><div class="deal-value">'+fmt(d.value)+'</div><div style="font-size:11px;color:var(--text3);margin-top:1px">'+esc(d.closeDate||'')+'</div></div></div>';
      }).join('')+
      (cards.length===0?'<div style="padding:10px 12px;font-size:12.5px;color:var(--text3)">Nenhum negócio</div>':'')+
    '</div>';
  }).join('');
}
function editDealSheet(id){
  var d=S.deals.find(function(x){return x.id===id});if(!d)return;
  document.getElementById('modal-title-text').textContent='Editar negócio';
  document.getElementById('modal-body').innerHTML=dealFormHTML(d)+saveBtn('saveDealModal(\''+id+'\')')+
    '<button class="btn-full" style="margin-top:8px;background:var(--red-bg);color:var(--red);border:1.5px solid var(--red)" onclick="deleteDeal(\''+id+'\');closeAdd()">Excluir negócio</button>';
  document.getElementById('add-modal').classList.add('open');
}
 
// ── ALERTS ────────────────────────────────────────────────────────────────
async function saveAlert(){
  var title=document.getElementById('al-title').value.trim();
  if(!title){toast('⚠️ Título obrigatório');return}
  var obj={title:title,type:document.getElementById('al-type').value,date:document.getElementById('al-date').value,client:document.getElementById('al-client').value.trim(),done:false};
  try{await fbAdd('alerts',obj);}
  catch(e){toast('❌ '+e.message);return;}
  document.getElementById('al-title').value='';
  document.getElementById('al-date').value='';
  document.getElementById('al-client').value='';
  toast('Alerta criado!');
}
async function toggleAlert(id){
  var a=S.alerts.find(function(x){return x.id===id});if(!a)return;
  try{await fbUpdate('alerts',id,{done:!a.done});}
  catch(e){toast('❌ '+e.message);}
}
async function deleteAlert(id){
  try{await fbDelete('alerts',id);toast('Alerta removido.');}
  catch(e){toast('❌ '+e.message);}
}
function renderAlerts(){
  // populate client datalist
  var dl=document.getElementById('al-client-list');
  if(dl){dl.innerHTML=S.contacts.map(function(c){return '<option value="'+esc(c.name)+'">'}).join('')}
  var pending=S.alerts.filter(function(a){return !a.done});
  var done=S.alerts.filter(function(a){return a.done});
  var el=document.getElementById('alerts-list');
  if(!S.alerts.length){el.innerHTML='<div class="empty"><div class="empty-icon">🔔</div><div class="empty-text">Nenhum alerta criado</div><div class="empty-sub">Use o formulário acima para criar</div></div>';return}
  function alertItem(a){
    return '<div class="alert-list-item">'+
      '<div class="alert-dot '+(a.done?'green':'amber')+'">'+a.type.split(' ')[0]+'</div>'+
      '<div class="alert-list-info">'+
        '<div class="alert-list-title" style="'+(a.done?'text-decoration:line-through;color:var(--text3)':'')+'"">'+esc(a.title)+'</div>'+
        '<div class="alert-list-meta">'+(a.date||'Sem data')+(a.client?' · '+esc(a.client):'')+'</div>'+
      '</div>'+
      '<input type="checkbox" '+(a.done?'checked':'')+' onclick="toggleAlert(\''+a.id+'\')" class="alert-check">'+
      '<button class="alert-del" onclick="deleteAlert(\''+a.id+'\')">×</button>'+
    '</div>';
  }
  el.innerHTML=(pending.length?'<div class="section-label">Pendentes ('+pending.length+')</div>'+pending.map(alertItem).join(''):'')
    +(done.length?'<div class="section-label" style="margin-top:12px">Concluídos ('+done.length+')</div>'+done.map(alertItem).join(''):'');
}
 
// ── INÍCIO ────────────────────────────────────────────────────────────────
function renderInicio(){
  var openDeals=S.deals.filter(function(d){return d.stage!=='Fechado'&&d.stage!=='Perdido'});
  var wonValue=S.deals.filter(function(d){return d.stage==='Fechado'}).reduce(function(a,d){return a+d.value},0);
  var pipeline=openDeals.reduce(function(a,d){return a+d.value},0);
  var h=new Date().getHours();
  var greet='Boa noite';if(h<12)greet='Bom dia';else if(h<18)greet='Boa tarde';
  var userName=currentUser&&currentUser.displayName?currentUser.displayName.split(' ')[0]:'';
  document.getElementById('hero-block').innerHTML=
    '<div class="hero-greeting">'+greet+(userName?', '+userName:'')+' 👋</div>'+
    '<div class="hero-name">Seu painel de vendas</div>'+
    '<div class="hero-tap-hint">Toque para ver detalhes completos →</div>'+
    '<div class="hero-stats">'+
      '<div class="hero-stat"><div class="hero-stat-label">Em aberto</div><div class="hero-stat-value">'+fmt(pipeline)+'</div><div class="hero-stat-sub">'+openDeals.length+' negócios</div></div>'+
      '<div class="hero-stat"><div class="hero-stat-label">Ganhos</div><div class="hero-stat-value">'+fmt(wonValue)+'</div><div class="hero-stat-sub">'+S.deals.filter(function(d){return d.stage==='Fechado'}).length+' fechados</div></div>'+
      '<div class="hero-stat"><div class="hero-stat-label">Clientes</div><div class="hero-stat-value">'+S.contacts.length+'</div><div class="hero-stat-sub">cadastrados</div></div>'+
      '<div class="hero-stat"><div class="hero-stat-label">Alertas</div><div class="hero-stat-value">'+S.alerts.filter(function(a){return !a.done}).length+'</div><div class="hero-stat-sub">pendentes</div></div>'+
    '</div>';
 
  // birthdays today
  var mmdd=todayMMDD();
  var bdays=S.contacts.filter(function(c){return c.birthday&&c.birthday===mmdd});
  var bel=document.getElementById('inicio-birthday');
  if(bdays.length){
    bel.innerHTML='<div class="section-label">🎂 Aniversariantes hoje</div>'+
      bdays.map(function(c){
        return '<div class="birthday-card">'+
          '<div class="birthday-icon">🎂</div>'+
          '<div class="birthday-info">'+
            '<div class="birthday-name">'+esc(c.name)+'</div>'+
            '<div class="birthday-sub">Feliz aniversário! 🎉</div>'+
          '</div>'+
          (cleanPhone(c.phone)?'<button class="sheet-btn" style="max-width:80px;font-size:12px" onclick="window.open(\'https://wa.me/55'+cleanPhone(c.phone)+'\',\'_blank\')">WhatsApp</button>':'')+
        '</div>';
      }).join('');
  } else {
    bel.innerHTML='';
  }
 
  // alerts preview — clicking opens contact
  var pending=S.alerts.filter(function(a){return !a.done}).slice(0,5);
  var ael=document.getElementById('inicio-alerts');
  if(!pending.length){ael.innerHTML='<div class="empty"><div class="empty-icon">✅</div><div class="empty-text">Tudo em dia!</div></div>';
  }else{
    ael.innerHTML=pending.map(function(a){
      var contact=a.client?S.contacts.find(function(c){return c.name===a.client}):null;
      var onclick=contact?'openContactSheet(\''+contact.id+'\')':"goTo('alertas',document.getElementById('nav-alertas'),'nav')";
      return '<div class="alert-card" onclick="'+onclick+'">'+
        '<div class="alert-dot amber">'+a.type.split(' ')[0]+'</div>'+
        '<div class="alert-info"><div class="alert-title">'+esc(a.title)+'</div><div class="alert-desc">'+(a.client||'')+(a.date?' · '+a.date:'')+'</div></div>'+
        '<div class="alert-time">'+a.type.replace(/.*\s/,'')+'</div></div>';
    }).join('');
  }
}
 
// ── STATS MODAL ───────────────────────────────────────────────────────────
function openStatsModal(){
  renderStatsFull();
  document.getElementById('stats-modal').classList.add('open');
}
function closeStatsModal(){document.getElementById('stats-modal').classList.remove('open')}
function renderStatsFull(){
  var total=S.deals.reduce(function(a,d){return a+d.value},0);
  var won=S.deals.filter(function(d){return d.stage==='Fechado'});
  var wonVal=won.reduce(function(a,d){return a+d.value},0);
  var lost=S.deals.filter(function(d){return d.stage==='Perdido'});
  var open=S.deals.filter(function(d){return d.stage!=='Fechado'&&d.stage!=='Perdido'});
  var winRate=S.deals.length?Math.round(won.length/S.deals.length*100):0;
  var avgDeal=won.length?Math.round(wonVal/won.length):0;
  var byClient={};S.deals.forEach(function(d){if(d.client){byClient[d.client]=(byClient[d.client]||0)+d.value}});
  var topClients=Object.keys(byClient).sort(function(a,b){return byClient[b]-byClient[a]}).slice(0,5);
  var maxVal=topClients.length?byClient[topClients[0]]:1;
 
  // mini donut style bar chart for stages
  var stageRows=STAGES.map(function(s){
    var sv=S.deals.filter(function(d){return d.stage===s}).reduce(function(a,d){return a+d.value},0);
    var sc=S.deals.filter(function(d){return d.stage===s}).length;
    var pct=total>0?Math.round(sv/total*100):0;
    return '<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px"><span style="font-weight:600">'+s+'</span><span style="color:var(--text2)">'+fmt(sv)+' · '+sc+' negócio'+(sc!==1?'s':'')+'</span></div><div class="progress-bar"><div class="progress-fill" style="width:'+pct+'%;background:'+stageColor(s)+'"></div></div></div>';
  }).join('');
 
  document.getElementById('stats-full-content').innerHTML=
    '<div class="stat-big"><div class="stat-big-label">Volume total</div><div class="stat-big-value">'+fmt(total)+'</div><div class="stat-big-sub">em '+S.deals.length+' negócios</div></div>'+
    '<div class="stat-row">'+
      '<div class="mini-stat"><div class="mini-stat-label">Ganhos</div><div class="mini-stat-value" style="color:var(--green)">'+fmt(wonVal)+'</div><div class="mini-stat-note">'+won.length+' fechados</div></div>'+
      '<div class="mini-stat"><div class="mini-stat-label">Em aberto</div><div class="mini-stat-value" style="color:#7c3aed">'+fmt(open.reduce(function(a,d){return a+d.value},0))+'</div><div class="mini-stat-note">'+open.length+' negócios</div></div>'+
    '</div>'+
    '<div class="stat-row">'+
      '<div class="mini-stat"><div class="mini-stat-label">Taxa de ganho</div><div class="mini-stat-value">'+winRate+'%</div><div class="mini-stat-note">'+(lost.length?lost.length+' perdidos':'sem perdidos')+'</div><div class="progress-bar"><div class="progress-fill" style="width:'+winRate+'%;background:var(--green)"></div></div></div>'+
      '<div class="mini-stat"><div class="mini-stat-label">Ticket médio</div><div class="mini-stat-value">'+fmt(avgDeal)+'</div><div class="mini-stat-note">por negócio fechado</div></div>'+
    '</div>'+
    '<div class="stat-big"><div class="stat-big-label">Por estágio</div>'+stageRows+'</div>'+
    '<div class="stat-big"><div class="stat-big-label">Clientes</div>'+
      '<div style="display:flex;gap:10px;flex-wrap:wrap">'+
        ['Novo','Potencial','Cliente','Inativo'].map(function(s){
          var cnt=S.contacts.filter(function(c){return c.status===s}).length;
          return '<div style="flex:1;min-width:80px;background:var(--bg3);border-radius:var(--radius-sm);padding:12px;text-align:center"><div style="font-size:20px;font-weight:800">'+cnt+'</div><div style="font-size:11px;color:var(--text3);font-weight:600;margin-top:2px">'+s+'</div></div>';
        }).join('')+
      '</div>'+
    '</div>'+
    (topClients.length?'<div class="card"><div class="section-label" style="margin-top:0">Top clientes por volume</div>'+
      topClients.map(function(name,i){
        var pct=Math.round(byClient[name]/maxVal*100);
        return '<div class="rank-item"><div class="rank-num">#'+(i+1)+'</div><div style="flex:1;min-width:0"><div class="rank-name">'+esc(name)+'</div><div class="progress-bar" style="margin-top:4px"><div class="progress-fill" style="width:'+pct+'%;background:var(--blue)"></div></div></div><div class="rank-value">'+fmt(byClient[name])+'</div></div>';
      }).join('')+'</div>':'');
}
 
// ── BADGES ────────────────────────────────────────────────────────────────
function updateBadges(){
  var n=S.alerts.filter(function(a){return !a.done}).length;
  ['badge-inicio','badge-alertas','sbadge-inicio','sbadge-alertas'].forEach(function(id){
    var el=document.getElementById(id);
    if(!el)return;
    if(n>0){el.style.display='flex';el.textContent=n}
    else{el.style.display='none'}
  });
}
 
// ── INSTALL BANNER ─────────────────────────────────────────────────────────
function detectPlatform(){
  var ua=navigator.userAgent||'';
  if(/iPhone|iPad|iPod/.test(ua))return 'ios';
  if(/Android/.test(ua))return 'android';
  return 'desktop';
}
function buildInstallOptions(){
  var platform=detectPlatform();
  var opts='';
  // Se o browser já capturou o evento nativo (Android/Desktop Chrome/Edge)
  if(_vxDeferredPrompt){
    opts='<div class="install-option">'+
      '<div class="install-option-icon">⚡</div>'+
      '<div><div class="install-option-title">Instalar agora</div>'+
      '<div class="install-option-desc">O VendEx será instalado como app nativo no seu dispositivo.</div>'+
      '<button class="install-btn" data-action="pwa-install">Instalar</button></div></div>';
  } else if(platform==='ios'){
    opts='<div class="install-option">'+
      '<div class="install-option-icon">📱</div>'+
      '<div><div class="install-option-title">Instalar no iPhone / iPad</div>'+
      '<div class="install-option-desc">No Safari, toque no ícone de compartilhar <strong>⎙</strong>, depois selecione <strong>"Adicionar à Tela de Início"</strong>. O VendEx ficará disponível como app.</div></div></div>';
  } else if(platform==='android'){
    opts='<div class="install-option">'+
      '<div class="install-option-icon">🤖</div>'+
      '<div><div class="install-option-title">Instalar no Android</div>'+
      '<div class="install-option-desc">Toque no menu do Chrome <strong>⋮</strong> e escolha <strong>"Adicionar à tela inicial"</strong> ou <strong>"Instalar app"</strong>.</div></div></div>';
  } else {
    opts='<div class="install-option">'+
      '<div class="install-option-icon">🖥️</div>'+
      '<div><div class="install-option-title">Versão Desktop</div>'+
      '<div class="install-option-desc">No Chrome ou Edge, clique no ícone <strong>⊕</strong> na barra de endereços para instalar o VendEx como aplicativo.</div></div></div>'+
      '<div class="install-option">'+
      '<div class="install-option-icon">📱</div>'+
      '<div><div class="install-option-title">Também disponível no celular</div>'+
      '<div class="install-option-desc">Abra o VendEx no smartphone e instale via menu do navegador.</div></div></div>';
  }
  document.getElementById('install-options').innerHTML=opts;
}
// Event delegation para botões de instalação (necessário com type="module")
document.addEventListener('click', function(e) {
  var action = e.target && e.target.getAttribute('data-action');
  if (action === 'pwa-install')      { triggerNativeInstall(); }
  else if (action === 'open-install') { openInstallSheet(); }
  else if (action === 'dismiss-install') { dismissInstall(); }
  else if (action === 'close-install')   { closeInstallSheet(); }
});

function triggerNativeInstall(){
  if(!_vxDeferredPrompt) return;
  _vxDeferredPrompt.prompt();
  _vxDeferredPrompt.userChoice.then(function(r){
    _vxDeferredPrompt=null;
    closeInstallSheet();
    if(r.outcome==='accepted'){
      localStorage.setItem('vx_install_dismissed','1');
      var tb=document.getElementById('install-topbar');
      if(tb) tb.style.display='none';
    }
  });
}
function showInstall(){
  // A topbar só aparece via beforeinstallprompt (nativo) ou na primeira visita mobile sem dismissed
  if(localStorage.getItem('vx_install_dismissed'))return;
  // No iOS nunca há beforeinstallprompt — mostra topbar manual
  if(detectPlatform()==='ios'){
    var tb=document.getElementById('install-topbar');
    if(tb) tb.style.display='flex';
  }
  // Android/Desktop: a topbar já é mostrada pelo listener beforeinstallprompt
}
function openInstallSheet(){
  buildInstallOptions();
  document.getElementById('install-banner').style.display='flex';
}
function closeInstallSheet(){
  document.getElementById('install-banner').style.display='none';
}
function dismissInstall(){
  localStorage.setItem('vx_install_dismissed','1');
  var tb=document.getElementById('install-topbar');
  if(tb) tb.style.display='none';
  closeInstallSheet();
}
 
// ── CONTEXTUAL NEW (footer + button) ──────────────────────────────────────
function openContextualNew(){
  if(curPage==='clientes') openNewClientModal();
  else if(curPage==='pipeline') openNewDealModal();
  else if(curPage==='alertas'){ document.getElementById('al-title').focus(); }
  else openNewDealModal(); // default from inicio
}
 
// ── HISTORY / BACK BUTTON ──────────────────────────────────────────────────
function pushState(name){
  history.pushState({vx:name},'',location.pathname+location.search);
}
function getTopModal(){
  if(document.getElementById('install-banner').style.display==='flex') return 'install';
  if(document.getElementById('stats-modal').classList.contains('open')) return 'stats';
  if(document.getElementById('add-modal').classList.contains('open')) return 'add';
  if(document.getElementById('contact-sheet').classList.contains('open')) return 'contact';
  return null;
}
window.addEventListener('popstate',function(e){
  var modal=getTopModal();
  if(modal==='install'){closeInstallSheet();pushState('app');return}
  if(modal==='stats'){closeStatsModal();pushState('app');return}
  if(modal==='add'){closeAdd();pushState('app');return}
  if(modal==='contact'){closeSheet('contact-sheet');pushState('app');return}
  // no modal open — if not on inicio, go to inicio
  if(curPage!=='inicio'){
    goTo('inicio',document.getElementById('nav-inicio'),'nav',true);
  } else {
    // already on inicio with nothing open — let browser handle (exit app)
    history.back();
  }
});
 
// Push initial state so we have something to pop
history.replaceState({vx:'inicio'},'',location.pathname+location.search);
 
// Wrap open functions to push history state
var _openNewClientModal=openNewClientModal;
openNewClientModal=function(){_openNewClientModal();pushState('modal-client')};
var _openNewDealModal=openNewDealModal;
openNewDealModal=function(){_openNewDealModal();pushState('modal-deal')};
var _openStatsModal=openStatsModal;
openStatsModal=function(){_openStatsModal();pushState('modal-stats')};
var _openContactSheet=openContactSheet;
openContactSheet=function(id){_openContactSheet(id);pushState('sheet-contact')};
var _editClientSheet=editClientSheet;
editClientSheet=function(id){_editClientSheet(id);pushState('modal-edit-client')};
var _editDealSheet=editDealSheet;
editDealSheet=function(id){_editDealSheet(id);pushState('modal-edit-deal')};
var _showInstall=showInstall;
showInstall=function(){_showInstall();};
 
// ── INIT: movido para onAuthStateChanged ──────────────────────────────────
 
// responsive: hide sidebar on mobile
(function(){
  function checkLayout(){
    var sidebar=document.getElementById('sidebar');
    var mainArea=document.getElementById('main-area');
    var dh=document.getElementById('desktop-header');
    if(window.innerWidth>=600){
      if(sidebar) sidebar.style.display='';
      if(dh) dh.style.display='';
    } else {
      if(sidebar) sidebar.style.display='none';
      if(dh) dh.style.display='none';
    }
  }
  checkLayout();
  window.addEventListener('resize',checkLayout);
})();
 
 
// ── AUTH STATE ─────────────────────────────────────────────────────────────
onAuthStateChanged(auth, function(user){
  if(user){
    if(!user.emailVerified){
      signOut(auth);
      document.getElementById('loading-screen').style.display='none';
      document.getElementById('app').style.display='none';
      document.getElementById('auth-screen').style.display='flex';
      showLogin();
      document.getElementById('auth-error').textContent='⚠️ Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
      return;
    }
    currentUser=user;
    document.getElementById('auth-screen').style.display='none';
    document.getElementById('loading-screen').style.display='none';
    document.getElementById('app').style.display='';
    startListeners();
    renderInicio();renderAlerts();updateBadges();renderPerfil();
    setTimeout(showInstall,800);
  }else{
    currentUser=null;
    stopListeners();
    S.contacts=[];S.deals=[];S.alerts=[];
    document.getElementById('app').style.display='none';
    document.getElementById('loading-screen').style.display='none';
    document.getElementById('auth-screen').style.display='flex';
  }
});
 
window.authLogin = async function(){
  var email=document.getElementById('auth-email').value.trim();
  var pass=document.getElementById('auth-pass').value;
  var errEl=document.getElementById('auth-error');
  errEl.textContent='';
  try{await signInWithEmailAndPassword(auth,email,pass);}
  catch(e){errEl.textContent=e.code==='auth/invalid-credential'?'E-mail ou senha incorretos.':e.message;}
};
window.authRegister = async function(){
  var name=document.getElementById('reg-name').value.trim();
  var email=document.getElementById('reg-email').value.trim();
  var pass=document.getElementById('reg-pass').value;
  var pass2=document.getElementById('reg-pass2').value;
  var errEl=document.getElementById('reg-error');
  errEl.textContent='';
  if(pass.length<6){errEl.textContent='Senha mínima: 6 caracteres.';return;}
  if(pass!==pass2){errEl.textContent='As senhas não conferem.';return;}
  try{
    var {sendEmailVerification}=await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
    var cred=await createUserWithEmailAndPassword(auth,email,pass);
    await updateProfile(cred.user,{displayName:name});
    await sendEmailVerification(cred.user);
    await signOut(auth);
    showLogin();
    toast('📧 Conta criada! Verifique seu e-mail para ativar o acesso.');
  }
  catch(e){errEl.textContent=e.code==='auth/email-already-in-use'?'Este e-mail já está em uso.':e.message;}
};
window.authLogout = async function(){await signOut(auth);};

// ── ESQUECI MINHA SENHA ────────────────────────────────────────────────────
window.showForgotPass = function(){
  document.getElementById('login-step').classList.remove('active');
  document.getElementById('forgot-step').classList.add('active');
  var emailVal=document.getElementById('auth-email').value;
  document.getElementById('forgot-email').value=emailVal;
  document.getElementById('forgot-msg').textContent='';
  document.getElementById('forgot-error').textContent='';
  setTimeout(function(){document.getElementById('forgot-email').focus();},100);
};
window.sendForgotPass = async function(){
  var {sendPasswordResetEmail}=await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
  var email=document.getElementById('forgot-email').value.trim();
  var msgEl=document.getElementById('forgot-msg');
  var errEl=document.getElementById('forgot-error');
  msgEl.textContent=''; errEl.textContent='';
  if(!email||!email.includes('@')){errEl.textContent='Digite um e-mail válido.';return;}
  try{
    await sendPasswordResetEmail(auth,email);
    msgEl.textContent='✅ Link enviado! Verifique sua caixa de entrada.';
  }
  catch(e){
    errEl.textContent=e.code==='auth/user-not-found'?'E-mail não encontrado.':e.message;
  }
};
 
// ── REGISTER STEPS ─────────────────────────────────────────────────────────
window.showRegister = function(){
  document.getElementById('auth-mode-login').style.display='none';
  document.getElementById('auth-mode-register').style.display='block';
  setRegStep(1);
  setTimeout(function(){document.getElementById('reg-name').focus();},100);
};
window.showLogin = function(){
  var fs=document.getElementById('forgot-step');
  if(fs) fs.classList.remove('active');
  document.getElementById('login-step').classList.add('active');
  document.getElementById('auth-mode-register').style.display='none';
  document.getElementById('auth-mode-login').style.display='block';
  document.getElementById('auth-email').focus();
};
function setRegStep(n){
  [1,2,3].forEach(function(i){
    document.getElementById('reg-step-'+i).classList.toggle('active',i===n);
    var dot=document.getElementById('rdot-'+i);
    dot.classList.toggle('active',i===n);
    dot.classList.toggle('done',i<n);
  });
}
window.regNext = function(step){
  if(step===1){
    var name=document.getElementById('reg-name').value.trim();
    if(!name){toast('⚠️ Digite seu nome');return;}
    setRegStep(2);
    setTimeout(function(){document.getElementById('reg-email').focus();},100);
  } else if(step===2){
    var email=document.getElementById('reg-email').value.trim();
    if(!email||!email.includes('@')){toast('⚠️ E-mail inválido');return;}
    setRegStep(3);
    setTimeout(function(){document.getElementById('reg-pass').focus();},100);
  }
};
window.regBack = function(step){
  if(step===2) setRegStep(1);
  else if(step===3) setRegStep(2);
};
 
// ── TOGGLE SENHA ───────────────────────────────────────────────────────────
window.togglePassVis = function(inputId, btn){
  var input=document.getElementById(inputId);
  var show=input.type==='password';
  input.type=show?'text':'password';
  btn.textContent=show?'🙈':'👁';
};
 
// ── PERFIL ─────────────────────────────────────────────────────────────────
function renderPerfil(){
  var u=currentUser;
  if(!u)return;
  var name=u.displayName||'Usuário';
  var inits=name.split(' ').slice(0,2).map(function(w){return w[0]}).join('').toUpperCase();
  var el=document.getElementById('profile-avatar-big');
  if(el)el.textContent=inits;
  var nel=document.getElementById('profile-name-big');
  if(nel)nel.textContent=name;
  var eel=document.getElementById('profile-email-big');
  if(eel)eel.textContent=u.email||'';
  // sync dark toggle
  var dt=document.getElementById('dark-toggle');
  if(dt)dt.checked=document.body.classList.contains('dark');
}
 
window.toggleDark = function(on){
  document.body.classList.toggle('dark',on);
  try{localStorage.setItem('vx_dark',on?'1':'0');}catch(e){}
};
 
// Apply saved dark preference on load
(function(){
  try{if(localStorage.getItem('vx_dark')==='1')document.body.classList.add('dark');}catch(e){}
})();
 
window.openChangePass = function(){
  document.getElementById('chpass-current').value='';
  document.getElementById('chpass-new').value='';
  document.getElementById('chpass-new2').value='';
  document.getElementById('chpass-error').textContent='';
  document.getElementById('chpass-backdrop').classList.add('open');
};
window.closeChangePass = function(){
  document.getElementById('chpass-backdrop').classList.remove('open');
};
window.submitChangePass = async function(){
  var {EmailAuthProvider, reauthenticateWithCredential, updatePassword} = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
  var errEl=document.getElementById('chpass-error');
  errEl.textContent='';
  var cur=document.getElementById('chpass-current').value;
  var novo=document.getElementById('chpass-new').value;
  var novo2=document.getElementById('chpass-new2').value;
  if(!cur){errEl.textContent='Digite a senha atual.';return;}
  if(novo.length<6){errEl.textContent='Nova senha mínima: 6 caracteres.';return;}
  if(novo!==novo2){errEl.textContent='As novas senhas não conferem.';return;}
  try{
    var credential=EmailAuthProvider.credential(currentUser.email,cur);
    await reauthenticateWithCredential(currentUser,credential);
    await updatePassword(currentUser,novo);
    closeChangePass();
    toast('✅ Senha alterada com sucesso!');
  }catch(e){
    if(e.code==='auth/wrong-password'||e.code==='auth/invalid-credential')errEl.textContent='Senha atual incorreta.';
    else errEl.textContent=e.message;
  }
};
 
// ── EXPOR FUNÇÕES GLOBALMENTE (type="module" isola o escopo) ───────────────
window.goTo               = goTo;
window.toast              = toast;
window.setClientFilter    = setClientFilter;
window.openNewClientModal = openNewClientModal;
window.openNewDealModal   = openNewDealModal;
window.closeAdd           = closeAdd;
window.saveClient         = saveClient;
window.deleteClient       = deleteClient;
window.openContactSheet   = openContactSheet;
window.editClientSheet    = editClientSheet;
window.closeSheet         = closeSheet;
window.selectDateOption   = selectDateOption;
window.saveDealModal      = saveDealModal;
window.deleteDeal         = deleteDeal;
window.editDealSheet      = editDealSheet;
window.saveAlert          = saveAlert;
window.toggleAlert        = toggleAlert;
window.deleteAlert        = deleteAlert;
window.openStatsModal     = openStatsModal;
window.closeStatsModal    = closeStatsModal;
window.openInstallSheet   = openInstallSheet;
window.triggerNativeInstall = triggerNativeInstall;
window.closeInstallSheet  = closeInstallSheet;
window.dismissInstall     = dismissInstall;
window.openContextualNew  = openContextualNew;
window.renderPerfil       = renderPerfil;
