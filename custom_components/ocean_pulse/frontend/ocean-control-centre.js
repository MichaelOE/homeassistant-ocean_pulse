/* Ocean Control Centre — dependency-free Lovelace prototype. */
const sections = {
  Energy: [['SOC','Battery'],['RANGE','Range'],['SOH','Battery health'],['HV_CAP','Battery energy'],['CHARGING','Charging'],['INSTANT_POWER_KW_CHARGE','Charge power'],['INSTANT_POWER_KW_DISCHARGE','Discharge power'],['AC_CHARGE_LAMP','AC status'],['DC_CHARGE_LAMP','DC status'],['AC_CHARGE_LAMP_COLOR','AC lamp colour'],['DC_CHARGE_LAMP_COLOR','DC lamp colour'],['INSTANT_POWER_KW','Battery power']],
  Security: [['DOOR_FL_OPEN','Front left'],['DOOR_FR_OPEN','Front right'],['DOOR_RL_OPEN','Rear left'],['DOOR_RR_OPEN','Rear right'],['TRUNK_OPEN','Boot'],['LOCK_STATUS','Locks']],
  Climate: [['CABIN_TEMP','Cabin'],['OUTDOOR_TEMP','Outside'],['DRIVER_TEMP','Driver setpoint'],['PASS_TEMP','Passenger setpoint'],['CLIMATE_ON','Climate'],['CLIMATE_STATE','Climate state'],['AMBIENT_TEMP','Ambient'],['AC_STATE','A/C'],['AC_AUTO','Automatic A/C'],['FAN_SPEED','Fan'],['RECIRCULATION','Recirculation'],['FRONT_DEFROST','Front defrost'],['REAR_DEFROST','Rear defrost'],['SEAT_HEAT_DRIVER','Driver seat'],['SEAT_HEAT_PASSENGER','Passenger seat'],['SEAT_HEAT_REAR_LEFT','Rear left seat'],['SEAT_HEAT_REAR_RIGHT','Rear right seat'],['STEERING_WHEEL_HEAT','Steering heat']],
  Journeys: [['MILEAGE','Odometer'],['current_trip','Current trip'],['previous_trip_distance','Previous trip'],['previous_trip_energy','Energy'],['previous_trip_regen','Regeneration'],['previous_trip_efficiency','Efficiency'],['previous_trip_avg_speed','Average speed'],['previous_trip_max_speed','Maximum speed'],['previous_trip_driving_time','Driving time'],['previous_trip_parked_time','Parked time'],['previous_trip_start','Trip start']],
  Diagnostics: [['BATTERY_12V','12V battery'],['NETWORK_STATE','Network'],['CAR_ASLEEP','Sleep state'],['POWER_MODE','Power mode'],['SCU_CONNECTED','SCU connection'],['SYNC_ON','Sync'],['installed_version','Firmware'],['installed_build','Build'],['last_update','Last update'],['LAST_PARKED_POLL_AT','Last parked poll'],['PARKED_POLL_INTERVAL_S','Poll interval'],['device_location','Location'],['device_name','Device name']]
};
const commands = [['doors_lock','Lock'],['doors_unlock','Unlock'],['trunk_activate','Open boot'],['cabin_temperature_15','Climate · 15 min'],['cabin_climate_off','Climate off'],['driver_seat_heat_med','Driver heat · medium'],['driver_seat_heat_off','Driver heat off'],['passenger_seat_heat_med','Passenger heat · medium'],['passenger_seat_heat_off','Passenger heat off']];
const demo = {SOC:['72','%'],RANGE:['198','mi'],SOH:['98','%'],CABIN_TEMP:['20','°C'],OUTDOOR_TEMP:['12','°C'],LOCK_STATUS:['off'],DOOR_FL_OPEN:['off'],DOOR_FR_OPEN:['off'],DOOR_RL_OPEN:['off'],DOOR_RR_OPEN:['off'],TRUNK_OPEN:['off'],CHARGING:['disconnected'],BATTERY_12V:['13.1','V'],CAR_ASLEEP:['asleep'],SEAT_HEAT_DRIVER:['Off'],SEAT_HEAT_PASSENGER:['Low'],SCU_CONNECTED:['on']};
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const missing = s => !s || ['unknown','unavailable'].includes(s.state);
const binaryLabel = (key,s) => key==='LOCK_STATUS' ? (s==='on'?'Unlocked':'Locked') : (/^DOOR_|^TRUNK_OPEN$/.test(key)?(s==='on'?'Open':'Closed'):(s==='on'?'On':'Off'));
function resolve(rows, device, domain, key) {
  const candidates=rows.filter(r=>r.platform==='ocean_pulse' && device && r.device_id===device && !r.disabled_by && r.entity_id.startsWith(domain+'.') && typeof r.unique_id==='string' && r.unique_id.slice(r.unique_id.indexOf('_')+1)===key);
  return candidates.length===1 ? candidates[0].entity_id : null;
}
class OceanControlCentre extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this.rows=[];this.devices=[];this.busy=false;this.notice='';this.generation=0;}
  setConfig(c){this.cfg={demo:false,remote_controls:false,steering:'rhd',colour:'#46515c',...c};this.device=this.cfg.device_id||null;this.rows=[];this.devices=[];this.loaded=false;this.notice='';this.generation++;this.disposeTwin();this.render();this.discover();}
  set hass(h){const first=!this._hass;this._hass=h;if(first||!this.loaded)this.discover();if(!this.shadowRoot.activeElement)this.render();else this.syncTwin();}
  disconnectedCallback(){this.disposeTwin();}
  connectedCallback(){this.render();}
  disposeTwin(){this.twinGeneration=(this.twinGeneration||0)+1;this.twin?.dispose();this.twin=null;this.twinHost=null;this.twinLoading=false;this.twinError='';}
  syncTwin(){
    const host=this.shadowRoot.querySelector('.twin-slot');if(!host)return;
    if(!this.twinHost){this.twinHost=document.createElement('div');this.twinHost.style.cssText='width:100%;height:270px';this.twinHost.hidden=true;}
    if(this.twinHost.parentNode!==host)host.append(this.twinHost);
    const flag=k=>{const s=this.state(k);return missing(s)?null:Number(s.state==='on');};
    const values={FL:flag('DOOR_FL_OPEN'),FR:flag('DOOR_FR_OPEN'),RL:flag('DOOR_RL_OPEN'),RR:flag('DOOR_RR_OPEN'),hatch:flag('TRUNK_OPEN'),handles:flag('LOCK_STATUS'),colour:this.cfg.colour,wheel:this.cfg.wheel};
    if(this.twin){this.twin.update(values);host.querySelector('.fallback').hidden=!!this.twin.asset;this.twinHost.hidden=!this.twin.asset;return;}
    if(this.twinError){host.insertAdjacentHTML('beforeend','<small>'+esc(this.twinError)+' · showing schematic</small>');return;}if(this.twinLoading)return;
    this.twinLoading=true;const g=this.twinGeneration;
    import(new URL('./ocean-renderer.js',import.meta.url).href).then(({OceanRenderer})=>{if(g!==this.twinGeneration)return;this.twin=new OceanRenderer(this.twinHost,new URL('./ocean-lite.glb',import.meta.url).href,()=>{if(g!==this.twinGeneration)return;this.twin=null;this.twinError='3D unavailable';this.twinHost.hidden=true;this.render();},()=>{if(g===this.twinGeneration)this.render();});this.twin.update(values);this.render();}).catch(()=>{if(g===this.twinGeneration){this.twinError='3D assets unavailable';this.twinHost.hidden=true;this.render();}}).finally(()=>{if(g===this.twinGeneration)this.twinLoading=false;});
  }
  setDemoStates(states){if(!this.cfg?.demo)return;this.cfg.demo_states={...states};this.render();}
  getCardSize(){return 8;}
  static getConfigElement(){return document.createElement('ocean-control-centre-editor');}
  static getStubConfig(){return {demo:true,remote_controls:false};}
  async discover(){
    if(!this.cfg||this.cfg.demo||!this._hass||this.loaded||this.loading===this.generation)return;
    const g=this.generation;this.loading=g;
    try {
      const [rows,devices]=await Promise.all([this._hass.callWS({type:'config/entity_registry/list'}),this._hass.callWS({type:'config/device_registry/list'})]);
      if(g!==this.generation)return;
      this.rows=rows;const ids=new Set(rows.filter(r=>r.platform==='ocean_pulse'&&r.device_id).map(r=>r.device_id));
      this.devices=devices.filter(d=>ids.has(d.id));
      if(!this.device&&this.devices.length===1)this.device=this.devices[0].id;
      this.loaded=true;this.notice='';
    } catch(e){if(g===this.generation){this.notice='Vehicle discovery failed. Check Home Assistant permissions and reload the card.';this.loaded=true;}}
    finally{if(g===this.generation){this.loading=null;this.render();}}
  }
  id(domain,key){return resolve(this.rows,this.device,domain,key);}
  state(key){
    if(this.cfg.demo){const d=this.cfg.demo_states?.[key]??demo[key];return d?{state:d[0],attributes:{unit_of_measurement:d[1]},entity_id:''}:null;}
    for(const domain of ['sensor','binary_sensor','switch','device_tracker']){const id=this.id(domain,key);if(id&&this._hass?.states[id])return this._hass.states[id];}
    return null;
  }
  value(key){const s=this.state(key);if(missing(s))return '—';let v=s.state;const binary=s.entity_id.startsWith('binary_sensor.')||(/^DOOR_|^TRUNK_OPEN$|^LOCK_STATUS$|^CLIMATE_ON$|^SCU_CONNECTED$/.test(key));if(binary)v=binaryLabel(key,v);else if(s.attributes.unit_of_measurement&&Number.isFinite(Number(v)))v=new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(Number(v));return v+(s.attributes.unit_of_measurement?' '+s.attributes.unit_of_measurement:'');}
  async command(domain,key,label,service){
    if(this.busy||!this.cfg.remote_controls)return;
    if(this.cfg.demo){this.notice='Demo: '+label+' simulated. No vehicle command sent.';this.render();return;}
    const target=this.id(domain,key), state=this._hass?.states[target];
    if(!target||!state||state.state==='unavailable'||(domain==='switch'&&missing(state)))return;
    if(!window.confirm(label+'? This sends a command to your vehicle.'))return;
    this.busy=true;this.notice='Sending '+label+'…';this.render();
    try{await this._hass.callService(domain,service,{entity_id:target});this.notice='Command submitted. Check vehicle telemetry for confirmation.';}
    catch(e){this.notice='Command failed. Check the integration and try again manually.';}
    finally{this.busy=false;this.render();}
  }
  car(){
    const col=/^#[0-9a-f]{6}$/i.test(this.cfg.colour)?this.cfg.colour:'#46515c';
    const paint=k=>{const s=this.state(k);return missing(s)?'#9aa3ad':s.state==='on'?'#f05f60':'#50c99a';};
    return '<svg viewBox="0 0 220 320" role="img" aria-label="Vehicle door status schematic"><rect x="49" y="8" width="122" height="304" rx="45" fill="'+col+'" stroke="#89939f" stroke-width="2"/><rect x="66" y="55" width="88" height="62" rx="15" fill="#18252f"/><rect x="67" y="140" width="86" height="105" rx="12" fill="#253640"/><path d="M69 28H151 M65 281H155" stroke="#d8e3eb" stroke-width="4" stroke-linecap="round"/>'+[['DOOR_FL_OPEN',49,120],['DOOR_FR_OPEN',161,120],['DOOR_RL_OPEN',49,181],['DOOR_RR_OPEN',161,181],['TRUNK_OPEN',77,287]].map(([k,x,y])=>'<rect x="'+x+'" y="'+y+'" width="'+(k==='TRUNK_OPEN'?66:10)+'" height="'+(k==='TRUNK_OPEN'?9:48)+'" rx="4" fill="'+paint(k)+'"/>').join('')+'<circle cx="'+(this.cfg.steering==='lhd'?84:136)+'" cy="126" r="8" fill="none" stroke="#d8e3eb" stroke-width="2"/></svg>';
  }
  render(){
    if(!this.cfg)return;
    const s=this.state('SOC'),percent=missing(s)?0:Math.max(0,Math.min(100,Number(s.state)||0));
    const name=this.cfg.demo?'Demo Ocean':this.devices.find(d=>d.id===this.device)?.name_by_user||this.devices.find(d=>d.id===this.device)?.name||'Ocean Control Centre';
    const fields=(items)=>items.map(([k,l])=>{const id=this.state(k)?.entity_id;return '<div class="metric"><span>'+esc(l)+'</span>'+(id?'<button class="detail" data-detail="'+esc(id)+'">'+esc(this.value(k))+'</button>':'<strong>'+esc(this.value(k))+'</strong>')+'</div>';}).join('');
    const controls=commands.filter(([k])=>this.cfg.demo||this.id('button',k)).map(([k,l])=>'<button data-key="'+k+'" '+(this.busy||(!this.cfg.demo&&(!this._hass?.states[this.id('button',k)]||this._hass.states[this.id('button',k)].state==='unavailable'))?'disabled':'')+'>'+esc(l)+'</button>').join('');
    const steering=this.id('switch','steering_wheel_heat');
    const selector=!this.cfg.demo&&this.devices.length>1?'<label>Vehicle <select id="vehicle"><option value="">Select vehicle</option>'+this.devices.map(d=>'<option value="'+esc(d.id)+'" '+(d.id===this.device?'selected':'')+'>'+esc(d.name_by_user||d.name||'Ocean')+'</option>').join('')+'</select></label>':'';
    this.shadowRoot.innerHTML='<style>:host{display:block}ha-card{padding:18px;color:var(--primary-text-color,#e7edf2);background:var(--ha-card-background,var(--card-background-color,#15202a));border-radius:18px}*{box-sizing:border-box}h2,h3,p{margin:0}h2{font-size:24px}h3{font-size:15px;margin-bottom:12px}small,span{color:var(--secondary-text-color,#a6b5c4)}.hero{display:grid;grid-template-columns:minmax(110px,1fr) minmax(120px,1fr);align-items:center;gap:16px;margin:20px 0}.hero svg{width:100%;max-height:260px}.soc{font-size:42px;line-height:1.2}.bar{height:8px;background:#80808040;border-radius:10px;margin:10px 0;overflow:hidden}.bar i{display:block;height:100%;background:#50c99a}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px}.section{padding:14px;border:1px solid #80808040;border-radius:12px}.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.metric{display:flex;flex-direction:column;gap:4px;overflow-wrap:anywhere}.metric span{font-size:12px}.metric strong,.metric .detail{font-size:14px;font-weight:600}.metric .detail{border:0;background:transparent;text-align:left;min-height:0;padding:0;text-decoration:underline;text-decoration-color:#80808070;overflow-wrap:anywhere}.controls{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}button,select{font:inherit;color:inherit;background:var(--secondary-background-color,#263544);border:1px solid #80808055;border-radius:10px;padding:10px;min-height:44px}button{cursor:pointer}button:disabled{opacity:.45;cursor:not-allowed}button:focus-visible,select:focus-visible{outline:2px solid #50c99a}p{margin:10px 0;font-size:13px}.legend{font-size:11px}@media(max-width:340px){.hero{grid-template-columns:1fr}.hero svg{max-height:190px}}</style><ha-card><small>OCEAN CONTROL CENTRE '+(this.cfg.demo?' · DEMO':'')+'</small><h2>'+esc(name)+'</h2>'+selector+'<div class="hero">'+(this.cfg.enable_3d?'<div class="twin-slot"><div class="fallback">'+this.car()+'</div></div>':this.car())+'<div><small>State of charge</small><div class="soc">'+esc(this.value('SOC'))+'</div><div class="bar"><i style="width:'+percent+'%"></i></div><h3>'+esc(this.value('RANGE'))+' range</h3><p>'+esc(this.value('LOCK_STATUS'))+' · '+esc(this.value('CAR_ASLEEP'))+'</p><small class="legend">Green closed · red open · grey unknown</small></div></div>'+(this.cfg.remote_controls?'<h3>Remote controls</h3><div class="controls">'+controls+(steering?'<button data-steer="on" '+(this.busy||missing(this._hass?.states[steering])?'disabled':'')+'>Steering heat on</button><button data-steer="off" '+(this.busy||missing(this._hass?.states[steering])?'disabled':'')+'>Steering heat off</button>':'')+'</div>':'<small>Remote controls disabled in card configuration.</small>')+'<p role="status">'+esc(this.notice)+'</p><div class="grid">'+Object.entries(sections).map(([title,items])=>'<section class="section"><h3>'+title+'</h3><div class="metrics">'+fields(items)+'</div></section>').join('')+'</div></ha-card>';
    if(this.cfg.enable_3d)this.syncTwin();
    this.shadowRoot.querySelector('#vehicle')?.addEventListener('change',e=>{this.disposeTwin();this.device=e.target.value||null;this.notice='';this.render();});
    this.shadowRoot.querySelectorAll('[data-detail]').forEach(b=>b.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:b.dataset.detail},bubbles:true,composed:true}))));
    this.shadowRoot.querySelectorAll('[data-key]').forEach(b=>b.addEventListener('click',()=>this.command('button',b.dataset.key,b.textContent,'press')));
    this.shadowRoot.querySelectorAll('[data-steer]').forEach(b=>b.addEventListener('click',()=>this.command('switch','steering_wheel_heat',b.textContent,'turn_'+b.dataset.steer)));
  }
}
if(!customElements.get('ocean-control-centre'))customElements.define('ocean-control-centre',OceanControlCentre);
window.customCards=window.customCards||[];
if(!window.customCards.some(c=>c.type==='ocean-control-centre'))window.customCards.push({type:'ocean-control-centre',name:'Ocean Control Centre',description:'Fisker Ocean vehicle dashboard'});

/* Catalogue data adapted from fisker-ocean-3d-model v3.0.0, CC BY 4.0.
   https://github.com/jdebardi/fisker-ocean-3d-model
   Original model: LagzDesign, https://sketchfab.com/3d-models/fisker-ocean-low-poly-f506bfe876864c04b68bdfc59070739a
   https://creativecommons.org/licenses/by/4.0/ */
const paintOptions = [["Great White","#e7e8e3"],["Night Drive","#10151b"],["Blue Planet","#245c99"],["Big Sur Blue","#4b627b"],["Silver Lining","#a5adb6"],["Horizon Gray","#69747d"],["Mariana","#202e40"],["Sun Soaked","#a28368"],["Sea Grass","#4d5c50"],["Red Planet","#a51e2c"],["Stealth Green","#485247"],["Black Pearl","#121a25"],["Marine Layer","#d7e0e9"],["Solar Orange","#d36529"]];
const wheelOptions = [["22 inch F3a SlipStream","F3A_22"],["22 inch F3b SlipStream Black","F3B_22"],["22 inch F5a AirGlider","F5A_22"],["22 inch F5b AirGlider Black","F5B_22"],["22 inch F6 Vortex","F6_22"],["20 inch F7 AeroStealth","F7_20"]];
class OceanControlCentreEditor extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this.cfg={};this.devices=[];this.loading=false;}
  setConfig(cfg){this.cfg={demo:false,remote_controls:false,steering:'rhd',colour:'#46515c',wheel:'F3A_22',enable_3d:false,...cfg};this.render();}
  set hass(h){this._hass=h;if(!this.loading&&!this.loaded)this.discover();}
  async discover(){
    this.loading=true;
    try{
      const [rows,devices]=await Promise.all([this._hass.callWS({type:'config/entity_registry/list'}),this._hass.callWS({type:'config/device_registry/list'})]);
      const ids=new Set(rows.filter(r=>r.platform==='ocean_pulse'&&r.device_id).map(r=>r.device_id));
      this.devices=devices.filter(d=>ids.has(d.id));this.loaded=true;
    }catch(e){this.error='Vehicle discovery unavailable; check permissions.';this.loaded=true;}
    finally{this.loading=false;this.render();}
  }
  change(key,value){const next={...this.cfg,[key]:value};if(key==='device_id'&&!value)delete next.device_id;this.cfg=next;this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:next},bubbles:true,composed:true}));this.render();}
  render(){
    const opts=(items,current)=>items.map(([name,value])=>'<option value="'+esc(value)+'" '+(current===value?'selected':'')+'>'+esc(name)+'</option>').join('');
    const deviceOptions=[['Automatic / choose on card',''],...this.devices.map(d=>[d.name_by_user||d.name||'Ocean',d.id])];
    if(this.cfg.device_id&&!this.devices.some(d=>d.id===this.cfg.device_id))deviceOptions.push(['Previously selected vehicle',this.cfg.device_id]);
    const colour=/^#[0-9a-f]{6}$/i.test(this.cfg.colour)?this.cfg.colour:'#46515c';
    this.shadowRoot.innerHTML='<style>:host{display:block;color:var(--primary-text-color)}label{display:grid;gap:6px;margin:16px 0}select,input{font:inherit;color:inherit;background:var(--card-background-color);border:1px solid var(--divider-color);padding:8px;border-radius:6px}input[type=checkbox]{width:20px;height:20px}.check{display:flex;align-items:center;gap:8px}small{color:var(--secondary-text-color)}</style><label>Vehicle<select data-key="device_id">'+opts(deviceOptions,this.cfg.device_id||'')+'</select></label><small>'+esc(this.error||'')+'</small><label>Paint preset<select data-key="colour">'+opts([['Custom',colour],...paintOptions],paintOptions.some(p=>p[1]===colour)?colour:colour)+'</select></label><label>Custom paint<input type="color" data-key="colour" value="'+colour+'"></label><label>Wheels (3D renderer)<select data-key="wheel">'+opts(wheelOptions,this.cfg.wheel)+'</select></label><label>Driving position<select data-key="steering">'+opts([['Right-hand drive','rhd'],['Left-hand drive','lhd']],this.cfg.steering)+'</select></label><label class="check"><input type="checkbox" data-key="enable_3d" '+(this.cfg.enable_3d?'checked':'')+'>Enable 3D vehicle (requires built assets)</label><label class="check"><input type="checkbox" data-key="demo" '+(this.cfg.demo?'checked':'')+'>Demo mode (no real commands)</label><label class="check"><input type="checkbox" data-key="remote_controls" '+(this.cfg.remote_controls?'checked':'')+'>Enable remote commands with confirmation</label>';
    this.shadowRoot.querySelectorAll('[data-key]').forEach(el=>el.addEventListener('change',()=>this.change(el.dataset.key,el.type==='checkbox'?el.checked:el.value)));
  }
}
if(!customElements.get('ocean-control-centre-editor'))customElements.define('ocean-control-centre-editor',OceanControlCentreEditor);
