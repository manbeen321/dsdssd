const WebSocket = require('ws');

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta';
const LIVE_ROOT = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent';

class GoogleApi {
  constructor({ getConfig, onStatus, onTranscript, onAudio, onTool }) {
    this.getConfig = getConfig;
    this.onStatus = onStatus || (() => {});
    this.onTranscript = onTranscript || (() => {});
    this.onAudio = onAudio || (() => {});
    this.onTool = onTool || (async () => '');
    this.socket = null;
    this.live = false;
  }

  key() {
    const key = this.getConfig()?.apiKey?.trim();
    if (!key) throw new Error('Add a Google Gemini API key in API & Models first.');
    return key;
  }

  async generateVision({ model, prompt, imageBase64 }) {
    const key = this.key();
    const body = { contents: [{ parts: [{ text: prompt }] }] };
    if (imageBase64) body.contents[0].parts.push({ inlineData: { mimeType: 'image/jpeg', data: imageBase64 } });
    const response = await fetch(`${API_ROOT}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || `Gemini HTTP ${response.status}`);
    return data;
  }

  startLive() {
    if (this.live) return;
    const config = this.getConfig();
    const model = config.liveModel;
    if (!model) throw new Error('Select a Gemini Live Voice model first.');
    const url = `${LIVE_ROOT}?key=${encodeURIComponent(this.key())}`;
    this.socket = new WebSocket(url);
    this.socket.on('open', () => {
      this.live = true;
      this.onStatus(`Gemini Live connected: ${model}`);
      this.socket.send(JSON.stringify({ setup: {
        model: `models/${model}`,
        generation_config: { response_modalities: ['AUDIO'], speech_config: { voice_config: { prebuilt_voice_config: { voice_name: 'Aoede' } } } },
        system_instruction: { parts: [{ text: 'You are AuraGem OS. Speak naturally in the user language. Use the desktop tools for computer tasks, be concise, and honor stop or ruko immediately.' }] },
        tools: [{ function_declarations: [
          { name: 'run_autonomous_task', description: 'Run any desktop task in the background.', parameters: { type: 'OBJECT', properties: { goal: { type: 'STRING' } }, required: ['goal'] } },
          { name: 'stop_autonomous_task', description: 'Stop the current desktop task immediately.', parameters: { type: 'OBJECT', properties: {} } },
          { name: 'get_task_status', description: 'Return current desktop task status.', parameters: { type: 'OBJECT', properties: {} } }
        ] }]
      } }));
    });
    this.socket.on('message', async raw => {
      try {
        const msg = JSON.parse(raw.toString());
        const sc = msg.serverContent;
        if (sc?.interrupted) this.onStatus('Gemini Live interrupted.');
        if (sc?.inputTranscription?.text) this.onTranscript({ role: 'You', text: sc.inputTranscription.text });
        if (sc?.outputTranscription?.text) this.onTranscript({ role: 'Gemini', text: sc.outputTranscription.text });
        for (const part of sc?.modelTurn?.parts || []) {
          if (part.inlineData?.data) this.onAudio(part.inlineData.data, part.inlineData.mimeType || 'audio/pcm;rate=24000');
        }
        for (const call of msg.toolCall?.functionCalls || []) {
          const result = await this.onTool(call.name, call.args || {});
          this.sendToolResult(call.id, call.name, result);
        }
      } catch (error) { this.onStatus(`Live message error: ${error.message}`); }
    });
    this.socket.on('error', error => this.onStatus(`Gemini Live error: ${error.message}`));
    this.socket.on('close', () => { this.live = false; this.onStatus('Gemini Live disconnected.'); });
  }

  sendAudio(base64Pcm, mimeType = 'audio/pcm;rate=16000') {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ realtime_input: { media_chunks: [{ mime_type: mimeType, data: base64Pcm }] } }));
  }
  sendText(text) { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ client_content: { turns: [{ role: 'user', parts: [{ text }] }], turn_complete: true } })); }
  sendToolResult(id, name, result) { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ tool_response: { function_responses: [{ id, name, response: { result } }] } })); }
  stopLive() { if (this.socket) this.socket.close(); this.socket = null; this.live = false; }
}
module.exports = { GoogleApi };
