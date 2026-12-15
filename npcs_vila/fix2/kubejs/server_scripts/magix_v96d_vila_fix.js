// MAGIX v96d - Atualiza os dialogos dos NPCs da vila ja colocados (fix 15/12: max 6 botoes e mensagens sem tag de cor).
// Quando um NPC mx_vila_<npc> sem a tag mx_fix2 carrega, roda a funcao magix:vila_fix/<npc> nele (data/magix/functions/vila_fix).
EntityEvents.spawned(event => {
  const e = event.entity
  if (!e || !e.tags.contains('mx_vila') || e.tags.contains('mx_fix2')) return
  let k = ''
  e.tags.forEach(t => { t = '' + t; if (t.indexOf('mx_vila_') == 0) k = t.substring(8) })
  if (!/^[a-z]+$/.test(k)) return
  const id = '' + e.uuid
  e.server.scheduleInTicks(40, () => {
    e.server.runCommandSilent('execute as ' + id + ' unless entity @s[tag=mx_fix2] run function magix:vila_fix/' + k)
  })
})
