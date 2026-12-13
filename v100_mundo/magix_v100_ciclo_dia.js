// MAGIX v100 (Claude, 13/12/2026): Dia de 1 hora e noite de 30 minutos (tempo real).
// Pedido do usuário (13/12): "preciso que o dia dure 1h e a noite 30min" (vanilla: ~10 min de dia + 7 de noite).
// Como funciona:
// - Desliga a regra doDaylightCycle e o próprio script avança o relógio do mundo normal, mais devagar:
//   dia (23500 a 12500, 13000 ticks do jogo) em MX100_DIA_MIN minutos; noite (12500 a 23500, 11000 ticks) em MX100_NOITE_MIN.
// - Nether/End usam o relógio do mundo normal, então ficam iguais.
// - Serene Seasons e Enhanced Celestials acompanham o relógio do mundo, então as estações e as luas continuam contando por dia.
//   Com o dia mais longo, cada estação (8 dias) passa a durar 8 x 1h30 = 12 h reais.
// - Dormir: como o vanilla só pula a noite com doDaylightCycle ligado, o script faz o mesmo (respeita a regra
//   playersSleepingPercentage). A Lua Sangrenta já impede dormir pelo próprio mod.
// Staff:
//   /mxtempo estado
//   /mxtempo amanhecer     pula para o PRÓXIMO amanhecer, sem zerar a contagem de dias (use no lugar de /time set day)
//   /mxtempo pausar | retomar   congela o relógio (para construir de dia ou eventos)
//   /mxtempo duracao <dia_min> <noite_min>
//   /mxtempo sono on|off
// IMPORTANTE: /time set day ZERA a contagem de dias do mundo (volta para o dia 0, lua cheia). Isso bagunça a previsão
// das luas do Enhanced Celestials e as estações. Use /mxtempo amanhecer.

let MX100_DIA_MIN = 60
let MX100_NOITE_MIN = 30
let MX100_NOITE_INI = 12500, MX100_NOITE_FIM = 23500
let $GameRulesMx100 = Java.loadClass('net.minecraft.world.level.GameRules')
let mx100Acc = 0
let mx100DormindoTicks = 0

function mx100Cfg(s) {
  let pd = s.persistentData
  return {
    dia: pd.getInt('mx100_dia_min') > 0 ? pd.getInt('mx100_dia_min') : MX100_DIA_MIN,
    noite: pd.getInt('mx100_noite_min') > 0 ? pd.getInt('mx100_noite_min') : MX100_NOITE_MIN,
    pausado: pd.getBoolean('mx100_pausado'),
    semSono: pd.getBoolean('mx100_sem_sono')
  }
}
function mx100Noite(t) { let m = ((t % 24000) + 24000) % 24000; return m >= MX100_NOITE_INI && m < MX100_NOITE_FIM }
function mx100Taxa(c, t) {
  return mx100Noite(t) ? (MX100_NOITE_FIM - MX100_NOITE_INI) / (c.noite * 1200) : (24000 - (MX100_NOITE_FIM - MX100_NOITE_INI)) / (c.dia * 1200)
}
function mx100ProxAmanhecer(t) { return (Math.floor(t / 24000) + 1) * 24000 }

ServerEvents.tick(e => {
  let s = e.server
  let L = s.overworld()
  let rules = L.getGameRules()
  if (s.tickCount % 100 == 7) {
    if (rules.getBoolean($GameRulesMx100.RULE_DAYLIGHT)) s.runCommandSilent('gamerule doDaylightCycle false')
  }
  let c = mx100Cfg(s)
  if (c.pausado) return
  let t = L.getDayTime()
  mx100Acc += mx100Taxa(c, t)
  if (mx100Acc >= 1) {
    let add = Math.floor(mx100Acc)
    mx100Acc -= add
    L.setDayTime(t + add)
  }
  // Dormir (checa a cada segundo)
  if (c.semSono || s.tickCount % 20 != 3) return
  let total = 0, dormindo = 0
  L.players.forEach(p => {
    if (p.isSpectator()) return
    total++
    if (p.isSleepingLongEnough()) dormindo++
  })
  let pct = rules.getInt($GameRulesMx100.RULE_PLAYERS_SLEEPING_PERCENTAGE)
  let precisa = Math.max(1, Math.ceil(total * pct / 100))
  if (total > 0 && dormindo >= precisa && mx100Noite(t)) {
    L.setDayTime(mx100ProxAmanhecer(t))
    mx100Acc = 0
    L.players.forEach(p => { if (p.isSleeping()) p.stopSleepInBed(false, false) })
  }
})
ServerEvents.commandRegistry(event => {
  let C = event.commands
  let Ints = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType')
  let msg = (ctx, t) => ctx.source.sendSystemMessage(Text.of(t))
  event.register(C.literal('mxtempo').requires(x => x.hasPermission(2))
    .then(C.literal('estado').executes(ctx => {
      let s = ctx.source.server, c = mx100Cfg(s), t = s.overworld().getDayTime()
      msg(ctx, 'mx100 dia ' + Math.floor(t / 24000) + ', hora ' + (t % 24000) + (mx100Noite(t) ? ' (noite)' : ' (dia)') +
        ' | dia ' + c.dia + ' min, noite ' + c.noite + ' min' + (c.pausado ? ' | PAUSADO' : '') + (c.semSono ? ' | sono não pula' : ''))
      return 1
    }))
    .then(C.literal('amanhecer').executes(ctx => {
      let L = ctx.source.server.overworld(), t = L.getDayTime()
      let alvo = (t % 24000) < 1000 ? Math.floor(t / 24000) * 24000 + 1000 : mx100ProxAmanhecer(t) + 1000
      L.setDayTime(alvo); mx100Acc = 0
      msg(ctx, 'Amanheceu (dia ' + Math.floor(alvo / 24000) + '). A contagem de dias continua.')
      return 1
    }))
    .then(C.literal('pausar').executes(ctx => { ctx.source.server.persistentData.putBoolean('mx100_pausado', true); msg(ctx, 'Relógio pausado.'); return 1 }))
    .then(C.literal('retomar').executes(ctx => { ctx.source.server.persistentData.putBoolean('mx100_pausado', false); msg(ctx, 'Relógio rodando.'); return 1 }))
    .then(C.literal('sono')
      .then(C.literal('on').executes(ctx => { ctx.source.server.persistentData.putBoolean('mx100_sem_sono', false); msg(ctx, 'Dormir pula a noite.'); return 1 }))
      .then(C.literal('off').executes(ctx => { ctx.source.server.persistentData.putBoolean('mx100_sem_sono', true); msg(ctx, 'Dormir NÃO pula a noite.'); return 1 })))
    .then(C.literal('duracao').then(C.argument('dia', Ints.integer(5, 600)).then(C.argument('noite', Ints.integer(5, 600)).executes(ctx => {
      let pd = ctx.source.server.persistentData
      pd.putInt('mx100_dia_min', Ints.getInteger(ctx, 'dia')); pd.putInt('mx100_noite_min', Ints.getInteger(ctx, 'noite'))
      msg(ctx, 'Dia ' + Ints.getInteger(ctx, 'dia') + ' min, noite ' + Ints.getInteger(ctx, 'noite') + ' min.')
      return 1
    }))))
  )
})
