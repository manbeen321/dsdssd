class AutoScroll { constructor(bridge) { this.bridge = bridge; this.timer = null; }
  control({ command, interval_seconds = 20, mode = 'page' }) { this.stop(); if (command === 'stop') return 'Auto-scroll stopped.'; if (command === 'once') { this.bridge.scroll(mode === 'shorts' ? -1 : -650); return 'Scrolled once.'; } this.timer = setInterval(() => this.bridge.scroll(mode === 'shorts' ? -1 : -650), Math.max(1, interval_seconds) * 1000); return `Auto-scroll started every ${interval_seconds}s.`; }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
}
module.exports = { AutoScroll };
