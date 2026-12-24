'use strict';

// The tray menu (and the one she opens when you right-click her), in Spanish and English.
// The Language submenu lists es and en (menu-state.js).

const TRAY = {
  en: {
    name: 'English',
    online: (port) => `Capri — listening on ${port}`,
    closeMenu: 'Close the menu', unstick: 'Unstick clicks', talkHint: 'listens / stops', teleport: 'Teleport', satellite: 'Look at the satellite', demo: 'Play demo', help: 'How does it work?', openChat: 'Open chat',
    show: 'Bring her back', hide: 'Put her away', sleep: 'Sleep', wake: 'Wake up',
    size: 'Size', small: 'Small', medium: 'Medium', large: 'Large', sound: 'Sound', mute: 'Mute',
    reply: 'Reply', replyVoice: 'Voice', replyBlips: 'Blips', replySilent: 'Silent',
    soundsDir: 'Open custom sounds folder', screen: 'Screen', wander: 'Wander around when idle',
    possess: 'Possess my windows', lang: 'Language', auto: 'Automatic (system)', startup: 'Start with Windows',
    micOn: 'Microphone: on', micOff: 'Microphone: off', micDevice: 'Input device', micDefault: 'Default',
    hooksOn: 'Claude Code hooks: installed', hooksOff: 'Install Claude Code hooks',
    hooksRemove: 'Remove Claude Code hooks', quit: 'Quit',
    voiceMissing: 'I don’t have a voice installed yet! 🎙️ You can type to me for now. If you want me to talk, the voice installs separately (guide in the README). A one-click installer is coming soon.',
    voiceFailed: 'My voice didn’t start. Check #bugs on Discord; you can type to me meanwhile.',
  },
  es: {
    name: 'Español',
    online: (port) => `Capri — escuchando en ${port}`,
    closeMenu: 'Cerrar menú', unstick: 'Destrabar clics', talkHint: 'escucha / detiene', teleport: 'Teletransportar', satellite: 'Mirar el satélite', demo: 'Ver la demo', help: '¿Cómo funciona?', openChat: 'Abrir chat',
    show: 'Traerla de vuelta', hide: 'Guardarla', sleep: 'Dormir', wake: 'Despertar',
    size: 'Tamaño', small: 'Pequeña', medium: 'Mediana', large: 'Grande', sound: 'Sonido', mute: 'Silenciar',
    reply: 'Respuesta', replyVoice: 'Voz', replyBlips: 'Blips', replySilent: 'Silencio',
    soundsDir: 'Abrir la carpeta de sonidos propios', screen: 'Pantalla', wander: 'Pasear cuando no pasa nada',
    possess: 'Poseer mis ventanas', lang: 'Idioma', auto: 'Automático (sistema)', startup: 'Iniciar con Windows',
    micOn: 'Micrófono: on', micOff: 'Micrófono: off', micDevice: 'Entrada', micDefault: 'Predeterminado',
    hooksOn: 'Hooks de Claude Code: instalados', hooksOff: 'Instalar los hooks de Claude Code',
    hooksRemove: 'Quitar los hooks de Claude Code', quit: 'Salir',
    voiceMissing: '¡Todavía no tengo voz instalada! 🎙️ Por ahora podés escribirme. Si querés hablarme, la voz se instala aparte (guía en el README). Pronto va a haber un botón para instalarla fácil.',
    voiceFailed: 'Mi voz no arrancó. Revisá #bugs en el Discord; mientras tanto, podés escribirme.',
  },
};

module.exports = { TRAY };
