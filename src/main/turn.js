'use strict';

// One turn: what you typed or said, from the first direct-command check to her reply. Direct
// orders never reach the model; the rest goes to whatever brain is selected, with the screen
// look, the weather fallback and the speech queue wired in. Cancelling is a whole turn.

const config = require('./config');
const state = require('./state');
const { enterTurn } = require('./timing');
const { isLookCommand } = require('./screen-look');
const { planMultiCommand, coalesceWindowRuns } = require('./multi-command');
const { isDirectCommand } = require('./direct-match');
const { isSleepCommand } = require('./sleep-command');
const { isQuitCommand } = require('./quit-command');
const { isClipCommand } = require('./clip-command');
const { isMuteCommand, isUnmuteCommand } = require('./mic-command');
const { isForgetCommand } = require('./forget-command');
const { parseMemoryCommand, runMemoryCommand, memoryReply } = require('./memory-command');
const { isStopTtsCommand } = require('./stop-tts-command');
const { parseNameCommand } = require('./name-command');
const { isWhatsNewCommand } = require('./whats-new');
const { isAbilitiesCommand } = require('./abilities');
const { parseQuickSearch } = require('./quick-search');
const { isWakeCommand } = require('./wake-command');
const { isOpenChatCommand } = require('./open-chat-command');
const { sideChatSpeakLine } = require('./side-chat-speak');
const { parseMusicCommand } = require('./music-command');
const { parsePcCommand, filterReplySnip } = require('./pc-actions');
const { parseFixCommand } = require('./fix-command');
const { readsAsReminderRequest, promisesReminder, parseReminderCommand } = require('./reminders');
const { isWeatherOrHolidayQuestion } = require('./weather');
const { logEvent, voiceLogPath } = require('./log');
const pcActions = require('./pc-actions');
const { usesLms } = require('./chat-providers');
const { parseQuickCommand, createQuickFlow } = require('./quick-command');
const { runners } = require('./quick-run');
const { skillOn } = require('./skills');
const { bindChatRelay, openSideChat } = require('./chat-window');
const { say: speak } = require('./speech-lang');

function createTurn(deps) {
  bindChatRelay(deps.getOverlay);
  const getOverlay = deps.getOverlay;
  function sendOverlay(channel, payload) {
    const o = getOverlay();
    if (!o || o.isDestroyed?.()) return;
    const wc = o.webContents;
    if (!wc || wc.isDestroyed?.()) return;
    try { wc.send(channel, payload); } catch { /* gone */ }
  }

  const {
    turns,
    quitFlow,
    announce,
    showLine,
    followUp,
    appReply,
    apps,
    allApps,
    answerQuit,
    askQuit,
    goFixReply,
    goNameReply,
    goWhatsNewReply,
    goAbilitiesReply,
    goSearchReply,
    goReminderReply,
    goSleepReply,
    goWakeReply,
    goClipReply,
    goMicReply,
    goForgetReply,
    pcReply,
    musicReply,
    runReplyAction,
    sayWithoutLlm,
    snapScreenForLook,
    weatherFallbackLine,
    startSpeakTurn,
    resetOverlayInput,
    getSystemFlow,
    getSpeakQueue,
    getLlm,
    getLms,
  } = deps;

  // Offline PC quick actions; cleanup and winget only run after her question gets a yes.
  const quick = createQuickFlow({
    run: runners,
    say: (text) => announce(text, { chat: true, badge: 'PC' }),
    openExternal: (url) => require('electron').shell.openExternal(url),
    log: (text) => logEvent(voiceLogPath(), `[capri] ${text}`),
    lang: () => {
      const { resolveLang, systemLanguages } = require('./lang');
      return resolveLang(config.load().lang, systemLanguages(require('electron').app));
    },
  });

  // The direct-command ladder, from a chat/voice line to her reply: null when it's for the model.
  // Shared by chat:send and the splitter, so every part of "minimiza todo y ve a dormir" runs the
  // same detectors as when it is said alone.
  async function directCommand(line) {
    const cfg = config.load(); // cfg.skills: a skill that is off skips its matcher below
    const fixOrder = parseFixCommand(line);
    if (fixOrder) {
      const done = goFixReply(fixOrder);
      if (done.line) return done; // a fix that can't be saved (too long) goes to the model
    }
    const newName = parseNameCommand(line);
    if (newName) return goNameReply(newName);
    if (isWhatsNewCommand(line)) return goWhatsNewReply();
    if (isAbilitiesCommand(line)) return goAbilitiesReply();
    const searchOrder = skillOn(cfg, 'quickSearch') ? parseQuickSearch(line) : null;
    if (searchOrder) return goSearchReply(searchOrder);
    const powerOrder = await getSystemFlow().command(line);
    if (powerOrder) return { ok: true };
    const reminderOrder = skillOn(cfg, 'reminders') ? parseReminderCommand(line, { timeZone: cfg.timeZone }) : null;
    if (reminderOrder) return goReminderReply(reminderOrder) || { ok: true };
    // stop speaking before system mute ("callate" ≠ silencio)
    if (isStopTtsCommand(line)) {
      getSpeakQueue()?.stop();
      followUp.cancel();
      return { ok: true, line: announce('Callada.', { chat: true, badge: 'CAPRI' }) };
    }
    // Weather/holiday questions go to the LLM with facts in temporalExtras; answerDirect is fallback only.
    // PC mute/theme/volume/snip/window before music so "silencio" / "poné modo oscuro" are not music.
    const pcOrder = skillOn(cfg, 'pcActions') ? parsePcCommand(line, { apps: allApps() }) : null;
    if (pcOrder) return pcReply(pcOrder);
    const quickOrder = skillOn(cfg, 'pcActions') ? parseQuickCommand(line) : null;
    if (quickOrder) return quick.command(quickOrder);
    const musicOrder = skillOn(cfg, 'music') ? parseMusicCommand(line, {
      herSong: cfg.music?.herSong,
      apps: allApps(),
    }) : null;
    if (musicOrder) return musicReply(musicOrder);
    if (isSleepCommand(line)) return goSleepReply();
    if (quitFlow.pending) return answerQuit(line);
    if (isQuitCommand(line)) return askQuit({ chat: true });
    if (isClipCommand(line)) return goClipReply();
    if (isMuteCommand(line)) return goMicReply(false);
    if (isUnmuteCommand(line)) return goMicReply(true);
    if (isForgetCommand(line)) return goForgetReply();
    const memoryOrder = parseMemoryCommand(line);
    if (memoryOrder) {
      const result = runMemoryCommand(memoryOrder);
      if (result.wrote) getLlm()?.reloadPersona?.();
      return { ok: true, line: announce(memoryReply(result), { chat: true, badge: 'MEM' }) };
    }
    // typing to her while she's DORMANT (or asking her to wake) brings her back, no model needed
    if (state.overlayFolded || isWakeCommand(line)) return goWakeReply();
    if (isOpenChatCommand(line)) {
      openSideChat();
      return { ok: true, line: announce(speak('Listo, ahí tenés el chat.', "Done, there's the chat."), { chat: true, badge: 'CHAT' }) };
    }
    const appOrder = await apps().command(line); // "abre Discord", "cierra Spotify"
    if (appOrder) return appReply(appOrder);
    return null;
  }

  // Every part already checked as direct: run them in order, unless one asks first ("¿seguro?") —
  // then the rest waits for the answer instead of firing blind.
  // Consecutive window snaps merge into one snapWindows so TTS hears a single combined line.
  async function runDirectSegments(segments) {
    let last = { ok: true };
    const appsList = allApps();
    const runs = coalesceWindowRuns(segments, (part) => parsePcCommand(part, { apps: appsList }));
    for (const run of runs) {
      const result = run.kind === 'window'
        ? await pcReply({ kind: 'window', value: run.value, snaps: run.snaps })
        : await directCommand(run.text);
      if (!result) break;
      last = result;
      if (getSystemFlow().pending || getSystemFlow().running || quitFlow.pending || apps().confirm.pending || quick.pending) break;
    }
    return last;
  }

    async function send(text, meta) {
      const line = String(text || '').trim();
      if (!line || !getOverlay()) return { ok: false };
      const info = meta && typeof meta === 'object' ? meta : null;
      const fromSideChat = info?.src === 'window';
      const turn = turns.begin(info?.src === 'voice' ? 'voice' : 'text', info?.turn, info?.stt);
      enterTurn(turn);
      const endDirect = (value) => {
        turns.noteNoLlm(turn);
        return value;
      };
      // her "¿seguro que apago la compu?" waiting for this answer (Paso 4G)
      const powerAnswer = await getSystemFlow().answer(line);
      if (powerAnswer) return endDirect({ ok: true });
      // her "¿borro los temporales?" / "¿actualizo?" waiting for this answer
      const quickAnswered = quick.pending ? await quick.answer(line) : null;
      if (quickAnswered) return endDirect(quickAnswered);
      // her "¿quisiste decir…?" / "¿seguro?" waiting for this answer (Paso 4C)
      const answered = await apps().answer(line);
      if (answered) return endDirect(appReply(answered));
      // several orders in one breath: only when every part is already direct, and sleep last.
      // A mixed line ("saluda y duerme") goes to the model whole: no partial execution.
      // While she's DORMANT any message wakes her first, as it always did.
      const segments = quitFlow.pending || state.overlayFolded
        ? null
        : planMultiCommand(line, (part) => isDirectCommand(part, allApps(), config.load().skills));
      if (segments) return endDirect(await runDirectSegments(segments));
      const direct = await directCommand(line);
      if (direct) return endDirect(direct);
      // Phase 6C: "mirá mi pantalla" → JPEG in memory when shareScreen is on and the brain can see.
      let lookImage = null;
      let didLook = false;
      try {
        if (skillOn(config.load(), 'screen') && isLookCommand(line)) {
          didLook = true;
          const cfgLook = config.load();
          if (!cfgLook.llm?.shareScreen) {
            sayWithoutLlm(speak('Activá «Enviar mi pantalla cuando le pida mirar» en Cerebro y pedímelo de nuevo.', 'Turn on "Send my screen when I ask her to look" in Brain and ask again.'));
            return endDirect({ ok: true });
          }
          lookImage = await snapScreenForLook();
          if (!lookImage) {
            sayWithoutLlm(speak('No puedo ver juegos en pantalla completa, ponelo en modo ventana sin bordes.', "I can't see fullscreen games. Put it in borderless window mode."));
            return endDirect({ ok: true });
          }
        }
        // the local stack is only waited for when LM Studio is the one who answers: an agent CLI or
        // Ollama run on their own, and LM Studio may not even be installed
        if (usesLms(config.load().llm?.provider)) {
          const boot = await getLms().whenReady();
          if (boot === 'failed') {
            const weatherLine = await weatherFallbackLine(line);
            if (weatherLine) {
              return endDirect({ ok: true, line: announce(weatherLine, { chat: true, badge: 'CLIMA' }) });
            }
            sendOverlay('chat:error', { kind: 'offline', text: speak('No pude despertar LM Studio. Revisa que esté instalado y vuelve a intentarlo.', "I couldn't wake LM Studio. Check that it's installed and try again.") });
            return endDirect({ ok: false });
          }
        }
        // Side chat speaks one short line at the end. Forcing speakId to 0 must
        // not blanket-stop: stop() with no live id sends stop_speak 0, and the
        // sidecar treats 0 as whatever utterance is live, which drops that line.
        const speakId = fromSideChat ? 0 : startSpeakTurn();
        if (!speakId && !fromSideChat) getSpeakQueue()?.stop();
        state.llmBusy = true;
        let said = '';
        let sideSpoken = false;
        let outcome = null;
        const reminderAsked = readsAsReminderRequest(line);
        const mayWeatherFallback = isWeatherOrHolidayQuestion(line);
        try {
          outcome = await getLlm().chat({
            user: line,
            image: lookImage,
            src: info?.src,
            onTiming: (ev) => {
              if (ev?.phase === 'request') turns.noteSend(turn);
            },
            onMood: (name) => getSpeakQueue()?.setMood?.(name),
            onToken: (piece) => {
              said += typeof piece === 'string' ? piece : piece?.text || '';
              sendOverlay('chat:token', piece);
              if (speakId && !fromSideChat) getSpeakQueue()?.feed(piece);
            },
            onDone: (payload) => {
              // the text first: on a weak GPU the voice can take many seconds, and the bubble is not
              // allowed to look ignored while the audio is generated.
              sendOverlay('chat:done', payload);
              if (fromSideChat && !payload?.toolLeak) {
                const short = sideChatSpeakLine(payload?.text || said);
                const id = startSpeakTurn();
                if (id && short) {
                  getSpeakQueue()?.feed(short);
                  getSpeakQueue()?.flush(id);
                  sideSpoken = true;
                }
              }
              followUp.reply(payload?.text || said, { spoken: Boolean((speakId && !payload?.toolLeak) || sideSpoken) });
              if (payload?.toolLeakUnknown && payload.toolLeak) {
                // logEvent already runs redactSecrets
                logEvent(voiceLogPath(), `[capri] tool-call leak: ${payload.toolLeak}`);
              }
              if (payload?.action) {
                const action = filterReplySnip(payload.action, line);
                if (action) void runReplyAction(action);
                else if (payload.action.kind === 'snip') {
                  logEvent(voiceLogPath(), '[capri] snip dropped: user did not ask to snip');
                }
              } else if (reminderAsked && promisesReminder(payload?.text || said)) {
                // no [remind:...] tag means nothing was saved: say it instead of letting her promise stand
                showLine(speak('No quedó agendado ningún recordatorio: repetímelo con la hora.', "No reminder was saved: say it again with the time."), {
                  chat: true, badge: 'RECORDATORIO',
                });
              }
              if (speakId && !fromSideChat) {
                if (payload?.toolLeak) {
                  // drop any leaked JSON already fed; speak only the friendly unknown line
                  getSpeakQueue()?.stop(speakId);
                  if (payload.text) {
                    const id = startSpeakTurn();
                    if (id) {
                      getSpeakQueue().feed(payload.text);
                      getSpeakQueue().flush(id);
                    }
                  }
                } else {
                  if (payload?.mood) getSpeakQueue()?.setMood?.(payload.mood);
                  getSpeakQueue()?.flush(speakId);
                }
              }
            },
            onError: (payload) => {
              if (speakId) getSpeakQueue()?.stop(speakId);
              turns.settleAudio(turn);
              followUp.reply('', {});
              // Weather/holiday: suppress chat:error; fallback line is shown below instead.
              if (!mayWeatherFallback) sendOverlay('chat:error', payload);
            },
          });
        } finally {
          const hadImage = Boolean(lookImage);
          state.llmBusy = false;
          lookImage = null; // drop the JPEG; never written to disk
          // who answered and how it went, with no key and no text of the answer (Paso 4K)
          if (outcome) logEvent(voiceLogPath(), `[capri] llm ${outcome.provider}/${outcome.model} ${outcome.outcome} image=${hadImage}: ${outcome.ms}ms`);
        }
        const finishLlm = (value) => {
          if (outcome) turns.noteLlm(turn, outcome);
          else turns.cancel(turn);
          return value;
        };
        if (outcome?.outcome === 'failed') {
          const weatherLine = await weatherFallbackLine(line);
          if (weatherLine) {
            return finishLlm({ ok: true, line: announce(weatherLine, { chat: true, badge: 'CLIMA' }) });
          }
          if (mayWeatherFallback) {
            sendOverlay('chat:error', { kind: 'offline', text: speak("No pude consultar el clima ahora.", "I couldn't check the weather right now.") });
          }
        }
        return finishLlm({ ok: true });
      } catch (err) {
        logEvent(voiceLogPath(), `[capri] chat failed: ${err?.message || err}`);
        const weatherLine = await weatherFallbackLine(line);
        if (weatherLine) {
          const value = { ok: true, line: announce(weatherLine, { chat: true, badge: 'CLIMA' }) };
          turns.noteNoLlm(turn);
          return value;
        }
        turns.cancel(turn);
        resetOverlayInput('chat-error');
        return { ok: false };
      } finally {
        if (didLook) resetOverlayInput('look-done');
      }
    }

  // chat:cancel: she stops talking and the turn is dropped
  function cancel() {
    getLlm()?.cancel();
    getSpeakQueue()?.stop();
    followUp.cancel();
    turns.cancelAll();
    resetOverlayInput('chat-cancel');
  }

  return { send, cancel };
}

module.exports = { createTurn };
