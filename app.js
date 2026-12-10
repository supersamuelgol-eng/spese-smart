const $ = (id) => document.getElementById(id);
const CATEGORIES = {
  expense: ["Alimentari","Casa","Trasporti","Bollette","Salute","Svago","Abbigliamento","Ristoranti","Altro"],
  income: ["Stipendio","Lavoro extra","Rimborsi","Regali","Altro"]
};
const COLORS = ["#4c8b65","#e3a06f","#7395b8","#b58ab7","#d17b70","#9aab70","#d0b45e","#6caaa4","#9b9b9b"];
const KEY = "spese-smart-v1";
let data = loadData();
let currentKind = "expense";
let editingId = null;
let deferredPrompt = null;
const now = new Date();
const monthKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
const today = () => `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
const euro = n => new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR"}).format(n || 0);
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function loadData(){try{return JSON.parse(localStorage.getItem(KEY))||{movements:[],budget:0}}catch{return {movements:[],budget:0}}}
function save(){localStorage.setItem(KEY,JSON.stringify(data));render()}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}
function monthMovements(key){return data.movements.filter(m=>m.date.slice(0,7)===key)}
function render(){
  const incomes=data.movements.filter(m=>m.kind==="income").reduce((s,m)=>s+m.amount,0);
  const expenses=data.movements.filter(m=>m.kind==="expense").reduce((s,m)=>s+m.amount,0);
  $("balance").textContent=euro(incomes-expenses);$("incomeTotal").textContent=euro(incomes);$("expenseTotal").textContent=euro(expenses);
  const selected=$("monthPicker").value||monthKey(now), mm=monthMovements(selected);
  const spent=mm.filter(m=>m.kind==="expense").reduce((s,m)=>s+m.amount,0);
  $("monthExpenses").textContent=euro(spent);
  $("monthProgress").style.width=data.budget?Math.min(100,spent/data.budget*100)+"%":"0%";
  $("budgetHint").textContent=data.budget?`${Math.round(spent/data.budget*100)}% del budget di ${euro(data.budget)}`:"Imposta un budget mensile";
  const recent=[...data.movements].sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created).slice(0,5);
  $("recentList").innerHTML=recent.map(movementHTML).join("");
  $("homeEmpty").style.display=recent.length?"none":"block";
  const filter=$("typeFilter").value, filterMonth=$("movementMonth").value;
  const all=[...data.movements].filter(m=>(filter==="all"||m.kind===filter)&&(!filterMonth||m.date.startsWith(filterMonth))).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created);
  $("allMovements").innerHTML=all.map(movementHTML).join("");
  $("movementEmpty").style.display=all.length?"none":"block";
  $("settingsBudget").textContent=data.budget?euro(data.budget):"Non impostato";
  renderStats();
}
function movementHTML(m){
  const isIn=m.kind==="income";
  return `<div class="movement"><div class="movement-symbol ${m.kind}">${isIn?"↙":"↗"}</div><div class="movement-main"><strong>${esc(m.title)}</strong><small>${esc(m.category)} · ${new Date(m.date+"T12:00:00").toLocaleDateString("it-IT")}</small></div><div class="movement-amount ${isIn?"positive":""}">${isIn?"+":"−"}${euro(m.amount)}</div><button class="delete-movement" data-delete="${m.id}" aria-label="Elimina movimento">×</button></div>`;
}
function renderStats(){
  const key=$("statsMonth").value||monthKey(now), mm=monthMovements(key);
  const ex=mm.filter(m=>m.kind==="expense"), inc=mm.filter(m=>m.kind==="income");
  const total=ex.reduce((s,m)=>s+m.amount,0), totalIn=inc.reduce((s,m)=>s+m.amount,0);
  $("statsTotal").textContent=euro(total);$("statsCount").textContent=`${ex.length} ${ex.length===1?"movimento":"movimenti"} in uscita`;
  const grouped={};ex.forEach(m=>grouped[m.category]=(grouped[m.category]||0)+m.amount);
  const rows=Object.entries(grouped).sort((a,b)=>b[1]-a[1]), max=rows[0]?.[1]||1;
  $("categoryChart").innerHTML=rows.length?rows.map(([name,value],i)=>`<div class="chart-row"><span>${esc(name)}</span><div class="bar-track"><div class="bar-fill" style="width:${value/max*100}%;background:${COLORS[i%COLORS.length]}"></div></div><strong>${euro(value)}</strong></div>`).join(""):`<p class="privacy-note">Nessuna spesa registrata in questo periodo.</p>`;
  $("categoryLegend").innerHTML=rows.map(([name],i)=>`<span><i class="dot" style="background:${COLORS[i%COLORS.length]}"></i>${esc(name)}</span>`).join("");
  const maxFlow=Math.max(total,totalIn,1);
  $("flowChart").innerHTML=`<div class="flow-col"><div class="flow-bars"><div class="flow-bar" style="height:${totalIn/maxFlow*100}%;background:#65a77c"></div><div class="flow-bar" style="height:${total/maxFlow*100}%;background:#e39a83"></div></div><span class="flow-label">Questo mese</span></div>`;
}
function openMovement(){
  editingId=null;currentKind="expense";$("movementForm").reset();$("date").value=today();setKind("expense");fillCategories();$("movementDialog").showModal();
}
function setKind(kind){currentKind=kind;document.querySelectorAll(".segment").forEach(b=>b.classList.toggle("active",b.dataset.kind===kind));fillCategories()}
function fillCategories(){const old=$("category").value; $("category").innerHTML=CATEGORIES[currentKind].map(c=>`<option>${c}</option>`).join("");if(CATEGORIES[currentKind].includes(old))$("category").value=old}
function openBudget(){ $("budgetAmount").value=data.budget||"";$("budgetDialog").showModal() }
function navigate(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===name+"View"));
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("selected",b.dataset.nav===name));
  $("addBtn").style.display=name==="settings"?"none":"block";
  if(name==="stats")renderStats();
}
$("addBtn").addEventListener("click",openMovement);
document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.nav)));
document.querySelectorAll(".segment").forEach(b=>b.addEventListener("click",()=>setKind(b.dataset.kind)));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
$("movementForm").addEventListener("submit",e=>{
  e.preventDefault();const amount=Number($("amount").value);
  if(!Number.isFinite(amount)||amount<=0)return;
  data.movements.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),title:$("description").value.trim(),amount,category:$("category").value,kind:currentKind,date:$("date").value,created:Date.now()});
  $("movementDialog").close();save();toast("Movimento salvato");
});
$("budgetForm").addEventListener("submit",e=>{e.preventDefault();const v=Number($("budgetAmount").value);if(v<=0)return;data.budget=v;$("budgetDialog").close();save();toast("Budget aggiornato")});
$("budgetBtn").addEventListener("click",openBudget);$("settingsBudgetBtn").addEventListener("click",openBudget);
$("monthPicker").value=monthKey(now);$("movementMonth").value=monthKey(now);$("statsMonth").value=monthKey(now);
["monthPicker","movementMonth","statsMonth","typeFilter"].forEach(id=>$(id).addEventListener("change",render));
document.addEventListener("click",e=>{const b=e.target.closest("[data-delete]");if(!b)return;const id=b.dataset.delete;if(confirm("Vuoi eliminare questo movimento?")){data.movements=data.movements.filter(m=>m.id!==id);save();toast("Movimento eliminato")}});
$("exportBtn").addEventListener("click",()=>{
  const rows=[["Data","Tipo","Descrizione","Categoria","Importo EUR"],...data.movements.map(m=>[m.date,m.kind==="income"?"Entrata":"Uscita",m.title,m.category,m.amount.toFixed(2)])];
  const csv="\uFEFF"+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(";")).join("\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="spese-smart-movimenti.csv";a.click();URL.revokeObjectURL(url);toast("Esportazione avviata");
});
$("clearBtn").addEventListener("click",()=>{if(confirm("ATTENZIONE: verranno eliminati tutti i movimenti e il budget. Continuare?")){data={movements:[],budget:0};save();toast("Dati cancellati")}});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").hidden=false});
$("installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("installBtn").hidden=true});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();
