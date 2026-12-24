# AuraGem OS

AuraGem OS is an Electron desktop AI agent for Windows with dynamic model discovery, a glass command capsule, a protected virtual cursor overlay, Windows UI Automation observation, and a generic Observe → Think → Act → Verify task loop.

## GitHub Actions build

Upload this folder to GitHub, including `.github/workflows/build_windows_exe.yml`. Open **Actions**, select **Build AuraGem OS Windows executable**, and click **Run workflow**. The workflow installs Node.js 20, runs `npm run check`, builds a portable Windows executable with Electron Builder, and uploads it as the `AuraGem-OS-windows-x64` artifact.

It also runs automatically when a tag such as `v1.0.0` is pushed.

## Dynamic model loading

Open the API & Models tab, choose Gemini or an OpenAI-compatible provider, enter the API key, optionally change the base URL, and click **Test Key & Load Models**. Gemini model pagination is followed until all models are loaded. Vision and Live dropdowns are populated from the returned capabilities; no fixed Gemini model list is required.

Settings are stored in Electron's user-data directory as `config.json`, not in the repository.

## Local development

```powershell
npm install
npm run check
npm start
```

`run_powershell` and UI Automation actions are Windows-only. The bridge safely reports a platform note when the app is inspected on Linux. Review sensitive actions before enabling fully autonomous operation.

## One Google API key

AuraGem OS uses one Google Gemini API key for all Google-backed functions: paginated model discovery, Vision/PC task reasoning, and the Gemini Live WebSocket session. Enter it once in **API & Models**, click **Test Key & Load Models**, select a Vision model and a Live model from the returned capabilities, then save. The key is stored in Electron's user-data `config.json`; it is not hardcoded into the application or committed to GitHub.

The Live engine supports native Gemini tool calls for `run_autonomous_task`, `stop_autonomous_task`, and `get_task_status`, allowing the same Live session to start and interrupt the desktop worker.
