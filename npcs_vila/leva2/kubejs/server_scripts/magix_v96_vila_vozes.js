// MAGIX v96 - Vozes dos NPCs da vila (1a e 2a leva: Joe ... Lesley, Dona Inha ... Lena)
// Os presets Easy NPC (config/easy_npc/preset/*/magix_vila_*.npc.snbt) chamam /mxvila <npc> <nn> como o jogador.
// Toca magix:vila.<npc>.<nn> (pacote MAGIX-Vozes-Vila) só para quem clicou, parando a fala anterior.
const MXV_NPCS = ['joe', 'aurora', 'sophie', 'jessie', 'ryan', 'kali', 'peach', 'lupi', 'diana', 'leona', 'binho', 'lesley', 'inha', 'garrith', 'nath', 'lidya', 'judith', 'rosalia', 'kiara', 'gandalf', 'bela', 'celso', 'sebastian', 'abigali', 'lena']

ServerEvents.commandRegistry(event => {
  const C = event.commands, A = event.arguments
  event.register(C.literal('mxvila')
    .then(C.argument('npc', A.WORD.create(event)).then(C.argument('fala', A.WORD.create(event)).executes(ctx => {
      let p = ctx.source.player; if (!p) return 0
      let npc = '' + A.WORD.getResult(ctx, 'npc'), fala = '' + A.WORD.getResult(ctx, 'fala')
      if (MXV_NPCS.indexOf(npc) < 0 || !/^[0-9]{2}$/.test(fala)) return 0
      p.server.runCommandSilent('execute as ' + p.username + ' at @s run stopsound @s voice')
      p.server.runCommandSilent('execute as ' + p.username + ' at @s run playsound magix:vila.' + npc + '.' + fala + ' voice @s ~ ~ ~ 1 1')
      return 1
    }))))
})
