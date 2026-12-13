// MAGIX v100 (Claude, 13/12/2026): Comunicado "as aulas vão começar".
// Pedido do usuário (13/12): comunicado de que as aulas vão começar, sem os períodos (ele ainda vai configurar).
// Nada é enviado sozinho: a staff dispara quando quiser.
//   /mxaulas previa      mostra o comunicado só para quem rodou (para conferir)
//   /mxaulas anunciar    toca o sino 3 vezes, título na tela e mensagem no chat para todos online
// Os textos ficam aqui em cima para editar fácil.

let MX100A_TITULO = 'As aulas vão começar'
let MX100A_SUBTITULO = 'Ravenhollow abre suas salas'
let MX100A_CHAT = [
  ['🔔 ', 'gold'], ['O sino de Ravenhollow tocou três vezes. ', 'yellow'],
  ['Alunos, as aulas vão começar!', 'gold']
]
let MX100A_CHAT2 = 'Os horários de cada período serão afixados no Salão em breve. Até lá: conheçam suas casas, preparem seus grimórios e voltem para dentro dos muros antes do pôr do sol.'

function mx100aEnviar(s, alvo) {
  let partes = MX100A_CHAT.map(x => ({ text: x[0], color: x[1], bold: x[1] == 'gold' }))
  let json = JSON.stringify(['', { text: '\n' }].concat(partes).concat([{ text: '\n' + MX100A_CHAT2 + '\n', color: 'gray', italic: true }]))
  s.runCommandSilent(`title ${alvo} times 10 80 20`)
  s.runCommandSilent(`title ${alvo} subtitle ${JSON.stringify({ text: MX100A_SUBTITULO, color: 'gray', italic: true })}`)
  s.runCommandSilent(`title ${alvo} title ${JSON.stringify({ text: MX100A_TITULO, color: 'gold' })}`)
  s.runCommandSilent(`tellraw ${alvo} ${json}`)
  ;[0, 25, 50].forEach(t => s.scheduleInTicks(t, () => {
    s.runCommandSilent(`execute as ${alvo} at @s run playsound minecraft:block.bell.use master @s ~ ~ ~ 1 0.7`)
  }))
  s.scheduleInTicks(60, () => s.runCommandSilent(`execute as ${alvo} at @s run playsound minecraft:block.bell.resonate master @s ~ ~ ~ 0.6 0.6`))
}

ServerEvents.commandRegistry(event => {
  let C = event.commands
  event.register(C.literal('mxaulas').requires(x => x.hasPermission(2))
    .then(C.literal('previa').executes(ctx => {
      let p = ctx.source.playerOrException
      mx100aEnviar(ctx.source.server, p.username)
      return 1
    }))
    .then(C.literal('anunciar').executes(ctx => {
      mx100aEnviar(ctx.source.server, '@a')
      ctx.source.sendSystemMessage(Text.of('Comunicado das aulas enviado para todos.'))
      return 1
    }))
  )
})
