const { spawn } = require('child_process');
const path = require('path');
class WinBridge {
  constructor({ onOverlay, onStatus }) { this.onOverlay = onOverlay; this.onStatus = onStatus; this.ps = null; this.req = 0; this.pending = new Map(); if (process.platform === 'win32') this.startPowerShell(); }
  startPowerShell() { const script = path.join(__dirname, 'uia_bridge.ps1'); this.ps = spawn('powershell.exe', ['-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',script], { stdio: ['pipe','pipe','pipe'] }); let buf=''; this.ps.stdout.on('data', d => { buf += d.toString(); let i; while ((i=buf.indexOf('\n')) >= 0) { const line=buf.slice(0,i).trim(); buf=buf.slice(i+1); if (!line) continue; try { const msg=JSON.parse(line); const p=this.pending.get(msg.id); if(p){this.pending.delete(msg.id); msg.error?p.reject(new Error(msg.error)):p.resolve(msg.result);} } catch {} } }); this.ps.stderr.on('data', d => this.onStatus(String(d).trim())); }
  call(command, args={}) { if (!this.ps) return Promise.resolve({ elements: [], screen: null, note: 'Windows UI Automation is available only on Windows.' }); const id=++this.req; return new Promise((resolve,reject)=>{ this.pending.set(id,{resolve,reject}); this.ps.stdin.write(JSON.stringify({id,command,args})+'\n'); }); }
  async observe() { return this.call('observe'); }
  async clickElement(id) { return this.call('click_element',{id}); }
  click(x,y,button='left') { this.onOverlay('overlay:cursor',{x,y,label:'Clicking...'}); return this.call('click_xy',{x,y,button}); }
  type(text) { return this.call('type_text',{text}); }
  drag(x1,y1,x2,y2) { this.onOverlay('overlay:drag',{x1,y1,x2,y2}); return this.call('drag',{x1,y1,x2,y2}); }
  scroll(amount) { return this.call('scroll',{amount}); }
  async runPowerShell(script) { return this.call('run_powershell',{script}); }
}
module.exports = { WinBridge };
