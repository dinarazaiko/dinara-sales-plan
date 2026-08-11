const regions=['СОВО','АРДТ','ВРДТ','ЗРДТ','СРДТ','ЦРДТ','ЮРДТ'];
const channels=['ЦАП','ПСС','УП'];
const metrics=['ШПД','FMS','IP TV'];
const unitMoneyPlan=1000000;
const baseNorm={СОВО:{ШПД:105,FMS:130,'IP TV':55},ЦАП:{ШПД:65,FMS:65,'IP TV':65},ПСС:{ШПД:30,FMS:30,'IP TV':30},УП:{ШПД:20,FMS:20,'IP TV':20}};
const unitSettings={};
const staffBody=document.querySelector('#staff-table tbody');
const template=document.querySelector('#row-template');
const filterRegion=document.querySelector('#filter-region');
const filterChannel=document.querySelector('#filter-channel');
const filterMetric=document.querySelector('#filter-metric');
const workingDays=document.querySelector('#working-days');
const settingsDialog=document.querySelector('#settings-dialog');
const settingRegion=document.querySelector('#setting-region');
const settingChannel=document.querySelector('#setting-channel');
const format=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(n);
const formatMoney=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(n)+' ₸';

document.querySelector('#month').value=new Date().toISOString().slice(0,7);
filterRegion.innerHTML+=regions.map(region=>`<option value="${region}">${region}</option>`).join('');
function refreshChannelFilter(){const available=filterRegion.value==='СОВО'?[]:channels;const previous=filterChannel.value;filterChannel.innerHTML='<option value="">Все подразделения</option>'+available.map(channel=>`<option value="${channel}">${channel}</option>`).join('');if(available.includes(previous))filterChannel.value=previous}

function addRow(data={},recalculate=true){
  const fragment=template.content.cloneNode(true),row=fragment.querySelector('tr');
  const region=row.querySelector('.region'),channel=row.querySelector('.channel');
  region.innerHTML=regions.map(item=>`<option ${data.region===item?'selected':''}>${item}</option>`).join('');
  function updateChannels(){const isSovo=region.value==='СОВО';channel.innerHTML=isSovo?'<option value="">—</option>':channels.map(item=>`<option ${data.channel===item?'selected':''}>${item}</option>`).join('');channel.disabled=isSovo}
  updateChannels();
  row.querySelector('.name').value=data.name||'';
  row.querySelector('.vacation-days').value=data.vacationDays||0;
  row.querySelector('.sick-days').value=data.sickDays||0;
  row.querySelector('.status').value=data.status??1;
  region.addEventListener('change',()=>{updateChannels();calculate()});
  row.addEventListener('input',calculate);row.addEventListener('change',calculate);
  row.querySelector('.delete').onclick=()=>{row.remove();calculate()};
  staffBody.append(fragment);if(recalculate)calculate();
}

function getEmployees(){return [...staffBody.querySelectorAll('tr')].map((row,index)=>({row,name:row.querySelector('.name').value.trim()||`Сотрудник ${index+1}`,region:row.querySelector('.region').value,channel:row.querySelector('.channel').value,vacationDays:Number(row.querySelector('.vacation-days').value)||0,sickDays:Number(row.querySelector('.sick-days').value)||0,status:Number(row.querySelector('.status').value)||0}))}
function matchesFilter(employee){return(!filterRegion.value||employee.region===filterRegion.value)&&(!filterChannel.value||employee.channel===filterChannel.value)}
function unitKey(employee){return `${employee.region}|${employee.region==='СОВО'?'—':employee.channel}`}
function getUnitSettings(region,channel){const key=`${region}|${region==='СОВО'?'—':channel}`;if(!unitSettings[key]){const source=baseNorm[region==='СОВО'?'СОВО':channel];unitSettings[key]={...source,money:unitMoneyPlan}}return unitSettings[key]}
settingRegion.innerHTML=regions.map(region=>`<option value="${region}">${region}</option>`).join('');
function refreshSettingChannels(){const isSovo=settingRegion.value==='СОВО';settingChannel.innerHTML=isSovo?'<option value="">—</option>':channels.map(channel=>`<option value="${channel}">${channel}</option>`).join('');settingChannel.disabled=isSovo}
function loadSettingFields(){const setting=getUnitSettings(settingRegion.value,settingChannel.value);document.querySelector('#setting-shpd').value=setting.ШПД;document.querySelector('#setting-fms').value=setting.FMS;document.querySelector('#setting-iptv').value=setting['IP TV'];document.querySelector('#setting-money').value=setting.money}
refreshSettingChannels();loadSettingFields();

function calculate(){
  const days=Math.max(1,Number(workingDays.value)||22),all=getEmployees(),units={};
  all.forEach(employee=>{
    const remainingDays=Math.max(0,days-employee.vacationDays-employee.sickDays);
    employee.availability=remainingDays/days;
    employee.weight=employee.availability*employee.status;
    const n=getUnitSettings(employee.region,employee.channel);
    employee.plan=Object.fromEntries(metrics.map(metric=>[metric,n[metric]*employee.weight]));
    employee.key=unitKey(employee);
    if(!units[employee.key])units[employee.key]={region:employee.region,channel:employee.channel,count:0,weight:0,plan:{ШПД:0,FMS:0,'IP TV':0},members:[],moneyPlan:n.money};
    const unit=units[employee.key];unit.count++;unit.weight+=employee.weight;unit.members.push(employee);metrics.forEach(metric=>unit.plan[metric]+=employee.plan[metric]);
  });
  Object.values(units).forEach(unit=>unit.members.forEach(employee=>employee.money=unit.weight?unit.moneyPlan*employee.weight/unit.weight:0));
  all.forEach(employee=>employee.row.classList.toggle('hidden-row',!matchesFilter(employee)));
  const selectedMetrics=filterMetric.value?[filterMetric.value]:metrics;
  const scoped=all.filter(matchesFilter),scopedUnits=Object.values(units).filter(unit=>matchesFilter({region:unit.region,channel:unit.channel}));
  const total={ШПД:0,FMS:0,'IP TV':0,money:0};
  scoped.forEach(employee=>{metrics.forEach(metric=>total[metric]+=employee.plan[metric]);total.money+=employee.money});
  const showTotal=selectedMetrics.length>1;
  document.querySelector('#filter-totals').innerHTML=selectedMetrics.map(metric=>`<div class="filter-total"><span>ИТОГО ${metric}</span><strong>${format(total[metric])} ед.</strong></div>`).join('')+`<div class="filter-total"><span>ДЕНЕЖНЫЙ ПЛАН</span><strong>${formatMoney(total.money)}</strong></div>`;
  document.querySelector('#kpis').innerHTML=[...selectedMetrics,...(showTotal?['Всего']:[])].map(metric=>`<article class="kpi"><span>${metric==='Всего'?'ОБЩИЙ ПЛАН':metric}</span><strong>${format(metric==='Всего'?selectedMetrics.reduce((sum,item)=>sum+total[item],0):total[metric])}</strong><small>единиц на месяц</small></article>`).join('');
  document.querySelector('#unit-table thead').innerHTML=`<tr><th>Регион</th><th>Канал</th><th>Сотрудников</th><th>Доступная нагрузка</th>${selectedMetrics.map(metric=>`<th>${metric}</th>`).join('')}${showTotal?'<th>Всего</th>':''}<th>План, ₸</th></tr>`;
  document.querySelector('#person-table thead').innerHTML=`<tr><th>Сотрудник</th><th>Регион</th><th>Канал</th><th>Нагрузка</th>${selectedMetrics.map(metric=>`<th>${metric}</th>`).join('')}${showTotal?'<th>Всего</th>':''}<th>План, ₸</th></tr>`;
  const span=5+selectedMetrics.length+(showTotal?1:0);
  document.querySelector('#unit-table tbody').innerHTML=scopedUnits.map(unit=>`<tr><td><b>${unit.region}</b></td><td>${unit.region==='СОВО'?'—':unit.channel}</td><td>${unit.count}</td><td class="capacity">${format(unit.weight)}</td>${selectedMetrics.map(metric=>`<td>${format(unit.plan[metric])}</td>`).join('')}${showTotal?`<td class="unit-total">${format(selectedMetrics.reduce((sum,metric)=>sum+unit.plan[metric],0))}</td>`:''}<td class="unit-total">${unit.weight?formatMoney(unit.moneyPlan):'Не распределён'}</td></tr>`).join('')||`<tr><td colspan="${span}">Нет сотрудников по выбранному фильтру.</td></tr>`;
  document.querySelector('#person-table tbody').innerHTML=scoped.map(employee=>`<tr><td><b>${employee.name}</b></td><td>${employee.region}</td><td>${employee.region==='СОВО'?'—':employee.channel}</td><td class="capacity">${format(employee.weight)}</td>${selectedMetrics.map(metric=>`<td>${format(employee.plan[metric])}</td>`).join('')}${showTotal?`<td class="unit-total">${format(selectedMetrics.reduce((sum,metric)=>sum+employee.plan[metric],0))}</td>`:''}<td class="unit-total">${formatMoney(employee.money)}</td></tr>`).join('')||`<tr><td colspan="${span}">Нет данных по выбранному фильтру.</td></tr>`;
}

function loadDemo(){staffBody.innerHTML='';for(let i=1;i<=22;i++)addRow({name:`СОВО — сотрудник ${i}`,region:'СОВО',vacationDays:i<=2?11:0},false);regions.filter(region=>region!=='СОВО').forEach(region=>{for(let i=1;i<=200;i++){const channel=i<=50?'ЦАП':i<=100?'ПСС':'УП';addRow({name:`${region} — сотрудник ${i}`,region,channel},false)}});calculate()}
function exportCsv(){const rows=[['Сотрудник','Регион','Канал','Нагрузка','ШПД','FMS','IP TV','План, ₸']],all=getEmployees(),days=Math.max(1,Number(workingDays.value)||22);all.filter(matchesFilter).forEach(employee=>{const weight=Math.max(0,days-employee.vacationDays-employee.sickDays)/days*employee.status;const unit=all.filter(item=>unitKey(item)===unitKey(employee));const sumWeight=unit.reduce((sum,item)=>sum+Math.max(0,days-item.vacationDays-item.sickDays)/days*item.status,0);const n=getUnitSettings(employee.region,employee.channel);rows.push([employee.name,employee.region,employee.region==='СОВО'?'—':employee.channel,weight,...metrics.map(metric=>n[metric]*weight),sumWeight?n.money*weight/sumWeight:0])});const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.join(';')).join('\n')],{type:'text/csv;charset=utf-8'}));link.download=`план-продаж-${document.querySelector('#month').value||'месяц'}.csv`;link.click();URL.revokeObjectURL(link.href)}
filterRegion.addEventListener('change',()=>{refreshChannelFilter();calculate()});filterChannel.addEventListener('change',calculate);filterMetric.addEventListener('change',calculate);workingDays.addEventListener('input',calculate);document.querySelector('#clear-filter').onclick=()=>{filterRegion.value='';filterMetric.value='';refreshChannelFilter();calculate()};document.querySelector('#add-row').onclick=()=>addRow();document.querySelector('#load-demo').onclick=loadDemo;document.querySelector('#export').onclick=exportCsv;
document.querySelector('#open-settings').onclick=()=>{loadSettingFields();settingsDialog.showModal()};document.querySelector('#close-settings').onclick=()=>settingsDialog.close();settingRegion.addEventListener('change',()=>{refreshSettingChannels();loadSettingFields()});settingChannel.addEventListener('change',loadSettingFields);document.querySelector('#settings-form').addEventListener('submit',event=>{event.preventDefault();const setting=getUnitSettings(settingRegion.value,settingChannel.value);setting.ШПД=Math.max(0,Number(document.querySelector('#setting-shpd').value)||0);setting.FMS=Math.max(0,Number(document.querySelector('#setting-fms').value)||0);setting['IP TV']=Math.max(0,Number(document.querySelector('#setting-iptv').value)||0);setting.money=Math.max(0,Number(document.querySelector('#setting-money').value)||0);settingsDialog.close();calculate()});document.querySelector('#reset-settings').onclick=()=>{const key=`${settingRegion.value}|${settingRegion.value==='СОВО'?'—':settingChannel.value}`;delete unitSettings[key];loadSettingFields();calculate()};loadDemo();
