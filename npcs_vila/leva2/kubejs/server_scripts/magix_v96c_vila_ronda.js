// MAGIX v96c - NPCs da vila que passeiam em volta de um ponto (tag mx_ronda_<raio>, ex.: mx_ronda_20)
// O ponto de partida ("casa") é onde o NPC estava quando o script o viu pela primeira vez.
// Não abrem portas, param quando um jogador chega perto (para conversar) e voltam se passarem do raio.
// OP: /mxvilacasa  -> redefine a casa dos NPCs de ronda a até 4 blocos de você para a posição atual deles.
const MXVR_INTERVALO = 40
const MXVR_VELOC = 0.5

function mxvrRaio(e) {
  let r = 0
  e.tags.forEach(t => { t = '' + t; if (t.indexOf('mx_ronda_') == 0) r = parseInt(t.substring(9)) })
  return r
}
function mxvrPertoDeJogador(level, e, d) {
  let achou = false
  level.players.forEach(p => { if (!achou && p.distanceToEntity(e) < d) achou = true })
  return achou
}
function mxvrCasa(e, forcar) {
  let pd = e.persistentData
  if (forcar || !pd.contains('mxvr_x')) {
    pd.putDouble('mxvr_x', e.x); pd.putDouble('mxvr_y', e.y); pd.putDouble('mxvr_z', e.z)
  }
  return [pd.getDouble('mxvr_x'), pd.getDouble('mxvr_y'), pd.getDouble('mxvr_z')]
}

ServerEvents.tick(event => {
  const s = event.server
  if (s.tickCount % MXVR_INTERVALO != 0) return
  let level = s.overworld()
  if (level.players.isEmpty()) return
  {
    level.getEntities().forEach(e => {
      let r = mxvrRaio(e)
      if (!r) return
      let nav
      try { nav = e.getNavigation() } catch (x) { return }
      try { nav.setCanOpenDoors(false) } catch (x) {}
      let c = mxvrCasa(e, false)
      if (mxvrPertoDeJogador(level, e, 5)) { nav.stop(); return }
      let dx = e.x - c[0], dz = e.z - c[2]
      if (dx * dx + dz * dz > r * r) { nav.moveTo(c[0], c[1], c[2], MXVR_VELOC); return }
      if (!nav.isDone()) return
      if (Math.random() > 0.3) return
      let ang = Math.random() * Math.PI * 2, dist = 3 + Math.random() * (r - 3)
      nav.moveTo(c[0] + Math.cos(ang) * dist, c[1], c[2] + Math.sin(ang) * dist, MXVR_VELOC)
    })
  }
})

ServerEvents.commandRegistry(event => {
  const C = event.commands
  event.register(C.literal('mxvilacasa').requires(src => src.hasPermission(2)).executes(ctx => {
    let p = ctx.source.player
    if (!p) return 0
    let n = 0
    p.level.getEntities().forEach(e => {
      if (mxvrRaio(e) && p.distanceToEntity(e) <= 4) { mxvrCasa(e, true); n++ }
    })
    p.tell('Casa redefinida para ' + n + ' NPC(s) de ronda.')
    return 1
  }))
})
