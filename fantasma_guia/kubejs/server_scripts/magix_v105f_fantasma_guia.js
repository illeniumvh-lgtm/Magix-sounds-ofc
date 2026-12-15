// MAGIX v105f (15/12/2026): Fantasma Guia, recepção de novos alunos sem a staff parar a gameplay.
// 1. Fantasma (Easy NPC com tag mx_fantasma, preset magix_fantasma_guia) flutua, solta almas e às vezes some por um instante.
// 2. /fantasma guiar <destino>: um fio de almas (só o jogador vê) leva até a escola, arena, portal, dormitório da casa ou vila.
// 3. Chegar perto de cada lugar marca os avanços magix:core/guia_* usados no capítulo "Primeira Semana em Ravenhollow".
// 4. Padrinhos: veterano da mesma casa apadrinha um calouro (/padrinho). Quando o calouro se forma, o padrinho pontua para a casa.
// 5. Discord: aviso genérico quando um aluno novo termina a criação do personagem (canal padrão do Discord Integration).
// Depende de: mx35Casa, mx35Nick (magix_v35_lobby.js), global.mx60Ponto (magix_v60_core.js), flag mx88_boas_vindas (v88).
// Vozes: magix:fantasma.NN (pacote de vozes). Se o som não existir no cliente, só não toca.

const MXFG_AABB = Java.loadClass('net.minecraft.world.phys.AABB')
const MXFG_DEST = {
  escola: { n: 'Escola de Ravenhollow', x: 278, y: 89, z: -314, r: 25, voz: '04' },
  arena: { n: 'Arena de Ravenhollow', x: -46, y: 82, z: -470, r: 20, voz: '06' },
  portal: { n: 'Portal para o Nether', x: 90, y: 73, z: -194, r: 12, voz: '07' },
  dorm_faeloria: { n: 'Dormitório de Faelória', x: 447, y: 68, z: -151, r: 18, voz: '05' },
  dorm_velmora: { n: 'Dormitório de Velmora', x: 472, y: 64, z: -315, r: 18, voz: '05' },
  dorm_zalthor: { n: 'Dormitório de Zalthor', x: 478, y: 70, z: -459, r: 18, voz: '05' }
}
const MXFG_ADV = { escola: 'escola', arena: 'arena', portal: 'portal', dorm_faeloria: 'dormitorio', dorm_velmora: 'dormitorio', dorm_zalthor: 'dormitorio' }
const MXFG_COR = 0xBFD9E0
const MXFG_HORAS_VETERANO = 10
const MXFG_MAX_AFILHADOS = 3
let mxfgFantasmas = [] // entidades em cache
let mxfgGuia = {} // uuid -> { d: chave, x, y, z, n, t }

const mxfgCmd = (s, c) => { try { s.runCommandSilent(c) } catch (x) { } }
const mxfgAv = (p, id) => mxfgCmd(p.server, `advancement grant ${p.username} only magix:${id}`)
const mxfgTemAv = (p, id) => { try { return p.persistentData.getBoolean('mxfg_av_' + id) } catch (x) { return false } }
const mxfgMarca = (p, id) => { if (mxfgTemAv(p, id)) return false; p.persistentData.putBoolean('mxfg_av_' + id, true); mxfgAv(p, 'core/guia_' + id); return true }
const mxfgCasa = p => { try { return mx35Casa(p) } catch (x) { return null } }
const mxfgNick = p => { try { return '' + mx35Nick(p) } catch (x) { return '' + p.username } }
const mxfgDiz = (p, t) => p.tell(Text.of('Fantasma: ').color(MXFG_COR).italic().append(Text.of(t).color(0xE6F2F5)))
const mxfgModo = p => { try { return p.isCreative() || p.isSpectator() } catch (x) { return false } }
const mxfgVoz = (p, nn) => {
  mxfgCmd(p.server, `execute as ${p.username} at @s run stopsound @s voice`)
  mxfgCmd(p.server, `execute as ${p.username} at @s run playsound magix:fantasma.${nn} voice @s ~ ~ ~ 1 1`)
}
const mxfgDist2 = (p, d) => { let dx = p.x - d.x, dz = p.z - d.z; return dx * dx + dz * dz }

// ---------- quem está perto do spawn: o fantasma ----------
function mxfgSpawn(s) { let b = s.overworld().getSharedSpawnPos(); return { x: b.getX() + 0.5, y: b.getY(), z: b.getZ() + 0.5 } }
function mxfgAchar(s) {
  let l = s.overworld(), sp = mxfgSpawn(s), out = []
  try {
    l.getEntitiesWithin(new MXFG_AABB(sp.x - 160, -64, sp.z - 160, sp.x + 160, 320, sp.z + 160)).forEach(e => {
      try { if (e.tags.contains('mx_fantasma')) out.push(e) } catch (x) { }
    })
  } catch (x) { console.error('[MAGIX v105 achar] ' + x) }
  mxfgFantasmas = out
}
function mxfgAnimar(s, t) {
  mxfgFantasmas.forEach(e => {
    try {
      if (!e.isAlive()) return
      let pd = e.persistentData
      if (!pd.contains('mxfg_y')) { pd.putDouble('mxfg_y', e.y); pd.putDouble('mxfg_x', e.x); pd.putDouble('mxfg_z', e.z); e.setNoGravity(true) }
      let by = pd.getDouble('mxfg_y'), fase = (e.id % 50) * 0.3
      e.setPos(pd.getDouble('mxfg_x'), by + 0.35 + Math.sin(t * 0.06 + fase) * 0.18, pd.getDouble('mxfg_z'))
      e.setDeltaMovement(0, 0, 0)
    } catch (x) { }
  })
}
function mxfgAura(s) {
  let noite = (s.overworld().getDayTime() % 24000) >= 12500
  mxfgFantasmas.forEach(e => {
    try {
      if (!e.isAlive()) return
      let x = e.x.toFixed(2), y = e.y.toFixed(2), z = e.z.toFixed(2)
      mxfgCmd(s, `execute in minecraft:overworld run particle minecraft:soul ${x} ${(e.y + 0.6).toFixed(2)} ${z} 0.25 0.5 0.25 0.01 ${noite ? 3 : 1}`)
      mxfgCmd(s, `execute in minecraft:overworld run particle minecraft:white_ash ${x} ${(e.y + 1).toFixed(2)} ${z} 0.4 0.7 0.4 0 ${noite ? 8 : 4}`)
      mxfgCmd(s, `execute in minecraft:overworld run particle minecraft:end_rod ${x} ${y} ${z} 0.2 0.05 0.2 0.005 1`)
      // de vez em quando, some por um instante, como quem passa através do mundo
      if (Math.random() < 0.08) {
        mxfgCmd(s, `effect give ${e.uuid} minecraft:invisibility 1 0 true`)
        mxfgCmd(s, `execute in minecraft:overworld run particle minecraft:sculk_soul ${x} ${(e.y + 1).toFixed(2)} ${z} 0.3 0.6 0.3 0.02 12`)
        mxfgCmd(s, `execute in minecraft:overworld run playsound minecraft:particle.soul_escape neutral @a ${x} ${y} ${z} 0.6 0.7`)
      }
    } catch (x) { }
  })
}

// ---------- fio de almas ----------
function mxfgDestino(p, chave) {
  if (chave == 'dormitorio') { let c = mxfgCasa(p); return c ? ['dorm_' + c, MXFG_DEST['dorm_' + c]] : [null, null] }
  if (chave == 'vila') { let sp = mxfgSpawn(p.server); return ['vila', { n: 'Vila (spawn)', x: sp.x, y: sp.y, z: sp.z, r: 12, voz: '10' }] }
  if (chave == 'fantasma') {
    let e = mxfgFantasmas.length ? mxfgFantasmas[0] : null, sp = mxfgSpawn(p.server)
    return ['fantasma', { n: 'Fantasma Guia', x: e ? e.x : sp.x, y: e ? e.y : sp.y, z: e ? e.z : sp.z, r: 5, voz: null }]
  }
  return MXFG_DEST[chave] ? [chave, MXFG_DEST[chave]] : [null, null]
}
function mxfgGuiar(p, chave, falar) {
  if ('' + p.level.dimension != 'minecraft:overworld') { mxfgDiz(p, 'Daqui eu não consigo te levar. Volte para Magix primeiro.'); return 0 }
  let r = mxfgDestino(p, chave), k = r[0], d = r[1]
  if (!d) { mxfgDiz(p, chave == 'dormitorio' ? 'Você ainda não tem casa... escolha seu caminho primeiro.' : 'Não conheço esse lugar.'); return 0 }
  mxfgGuia['' + p.uuid] = { d: k, x: d.x, y: d.y, z: d.z, r: d.r, n: d.n, t: Date.now() }
  if (falar && d.voz) mxfgVoz(p, d.voz)
  mxfgDiz(p, 'Siga as almas até ' + d.n + '.')
  p.tell(Text.of('  /fantasma parar').gray().italic().clickRunCommand('/fantasma parar').append(Text.of(' para dispensar o fio de almas.').darkGray()))
  return 1
}
function mxfgFio(s) {
  s.players.forEach(p => {
    try {
      let g = mxfgGuia['' + p.uuid]
      if (!g) return
      if (Date.now() - g.t > 20 * 60000 || '' + p.level.dimension != 'minecraft:overworld') { delete mxfgGuia['' + p.uuid]; return }
      let dx = g.x - p.x, dz = g.z - p.z, dist = Math.sqrt(dx * dx + dz * dz)
      if (dist <= g.r) {
        delete mxfgGuia['' + p.uuid]
        mxfgCmd(s, `execute at ${p.username} run particle minecraft:soul ~ ~1 ~ 0.6 0.8 0.6 0.03 30 force ${p.username}`)
        mxfgCmd(s, `execute at ${p.username} run playsound minecraft:block.amethyst_block.resonate player ${p.username} ~ ~ ~ 0.8 0.8`)
        p.setStatusMessage(Text.of('✦ ' + g.n + ' ✦').color(MXFG_COR))
        if (g.d != 'fantasma') { mxfgVoz(p, '10'); mxfgDiz(p, 'Chegamos. Agora você sabe o caminho.') }
        else mxfgDiz(p, 'Aqui. Clique em mim quando quiser conversar.')
        return
      }
      let ux = dx / dist, uz = dz / dist, by = p.y + 0.9
      for (let i = 2; i <= 9; i += 1.5) {
        let px = (p.x + ux * i).toFixed(2), pz = (p.z + uz * i).toFixed(2), py = (by + Math.sin(i + Date.now() / 300) * 0.15).toFixed(2)
        mxfgCmd(s, `particle minecraft:soul_fire_flame ${px} ${py} ${pz} 0 0 0 0 1 force ${p.username}`)
      }
      mxfgCmd(s, `particle minecraft:soul ${(p.x + ux * 10).toFixed(2)} ${(by + 0.3).toFixed(2)} ${(p.z + uz * 10).toFixed(2)} 0.1 0.2 0.1 0.01 2 force ${p.username}`)
      p.setStatusMessage(Text.of('✦ ' + g.n + ' · ' + Math.round(dist) + ' blocos').color(MXFG_COR))
    } catch (x) { console.error('[MAGIX v105 fio] ' + x) }
  })
}

// ---------- lugares visitados, primeira noite ----------
function mxfgVisitas(s) {
  let noite = (s.overworld().getDayTime() % 24000)
  s.players.forEach(p => {
    try {
      if (mxfgModo(p) || '' + p.level.dimension != 'minecraft:overworld') return
      let pd = p.persistentData
      Object.keys(MXFG_DEST).forEach(k => {
        let d = MXFG_DEST[k], id = MXFG_ADV[k]
        if (mxfgTemAv(p, id)) return
        if (id == 'dormitorio' && k != 'dorm_' + mxfgCasa(p)) return
        if (mxfgDist2(p, d) <= (d.r + 5) * (d.r + 5)) { if (mxfgMarca(p, id)) p.tell(Text.of('✦ Você conheceu: ' + d.n).color(MXFG_COR)) }
      })
      // primeira noite: 10 minutos acordado na névoa (sem morrer) e ver o amanhecer
      if (!mxfgTemAv(p, 'noite') && pd.getBoolean('mx88_boas_vindas')) {
        if (noite >= 13000 && noite < 23000) pd.putInt('mxfg_noite', pd.getInt('mxfg_noite') + 1)
        else if ((noite >= 23000 || noite < 2000) && pd.getInt('mxfg_noite') >= 120) {
          mxfgMarca(p, 'noite')
          mxfgDiz(p, 'Você viu o sol nascer. Nem todos veem.')
        }
      }
    } catch (x) { console.error('[MAGIX v105 visitas] ' + x) }
  })
}
EntityEvents.death(e => { try { let m = e.entity; if (m && m.isPlayer()) m.persistentData.putInt('mxfg_noite', 0) } catch (x) { } })

// ---------- Discord ----------
function mxfgDiscord(p) {
  try {
    let DI = Java.loadClass('de.erdbeerbaerlp.dcintegration.common.DiscordIntegration').INSTANCE
    if (!DI) return
    let ch = null
    try { ch = DI.getChannel() } catch (x) { }
    if (!ch) try { let id = '' + Java.loadClass('de.erdbeerbaerlp.dcintegration.common.storage.Configuration').instance().general.botChannel; ch = DI.getJDA().getTextChannelById(id) } catch (x) { }
    if (!ch) { console.warn('[MAGIX v105] canal padrão do Discord não encontrado'); return }
    let casa = mxfgCasa(p), nomes = { faeloria: 'Faelória', velmora: 'Velmora', zalthor: 'Zalthor' }
    let EB = Java.loadClass('net.dv8tion.jda.api.EmbedBuilder'), MB = Java.loadClass('net.dv8tion.jda.api.utils.messages.MessageCreateBuilder')
    let e = new EB()
    e.setColor(9323693)
    e.setTitle('✦ Um novo aluno em Ravenhollow')
    e.setDescription('**' + mxfgNick(p) + '** acaba de entrar em Magix' + (casa ? ' e agora pertence a **' + nomes[casa] + '**' : '') + '.\n' +
      'Veteranos' + (casa ? ' de ' + nomes[casa] : '') + ' podem apadrinhar no jogo com `/padrinho ' + p.username + '`.')
    e.setFooter('MAGIX • Ravenhollow, 1347')
    let L = Java.loadClass('java.util.ArrayList'), lista = new L(); lista.add(e.build())
    let msg = new MB().setEmbeds(lista).build()
    ch['sendMessage(net.dv8tion.jda.api.utils.messages.MessageCreateData)'](msg).queue()
  } catch (x) { console.error('[MAGIX v105 discord] ' + x) }
}

// ---------- chegada de um aluno novo ----------
function mxfgChegou(p) {
  let s = p.server
  mxfgDiscord(p)
  // veteranos da mesma casa online recebem um convite clicável
  let casa = mxfgCasa(p)
  s.players.forEach(o => {
    try {
      if ('' + o.uuid == '' + p.uuid || !mxfgVeterano(o) || (casa && mxfgCasa(o) != casa)) return
      o.tell(Text.of('✦ ').color(MXFG_COR).append(Text.of(mxfgNick(p)).aqua()).append(Text.of(' é calouro da sua casa. ').gray())
        .append(Text.of('[Apadrinhar]').gold().clickRunCommand('/padrinho ' + p.username).hover('Oferecer apadrinhamento')))
    } catch (x) { }
  })
  // depois das boas-vindas faladas, o fantasma chama
  let chamar = () => {
    try {
      if (!p.isAlive() || p.hasDisconnected && p.hasDisconnected()) return
      mxfgVoz(p, '01')
      mxfgCmd(s, `execute at ${p.username} run particle minecraft:sculk_soul ~ ~1 ~ 1 1 1 0.02 20 force ${p.username}`)
      p.tell(Text.of('Uma presença fria passa por você...').color(MXFG_COR).italic())
      mxfgDiz(p, 'Psiu. Aqui. Não tenha medo, eu também já fui aluno daqui. Venha, eu te mostro Ravenhollow.')
      mxfgGuiar(p, 'fantasma', false)
    } catch (x) { console.error('[MAGIX v105 chamar] ' + x) }
  }
  if (global.mxQuandoPronto) global.mxQuandoPronto(p, 700, chamar); else s.scheduleInTicks(700, chamar)
}
PlayerEvents.loggedIn(e => {
  try {
    let p = e.player, pd = p.persistentData
    if (!pd.getBoolean('mx88_boas_vindas')) pd.putBoolean('mxfg_pend', true)
    // padrinho que estava offline quando o afilhado se formou
    let fila = mxfgFila(p.server), u = '' + p.uuid
    if (fila[u]) { let f = fila[u]; delete fila[u]; mxfgSalvaFila(p.server, fila); p.server.scheduleInTicks(200, () => mxfgPagaPadrinho(p, f)) }
  } catch (x) { console.error('[MAGIX v105 login] ' + x) }
})

// ---------- padrinhos ----------
function mxfgHoras(p) {
  try { return p.stats.getPlayTime() / 72000 } catch (x) { }
  try { let ST = Java.loadClass('net.minecraft.stats.Stats'); return p.getStats().getValue(ST.CUSTOM.get(ST.PLAY_TIME)) / 72000 } catch (x) { }
  return 0
}
function mxfgVeterano(p) {
  try { if (p.hasPermissions(2)) return true } catch (x) { }
  let pd = p.persistentData
  return pd.getBoolean('mx88_boas_vindas') && (pd.getBoolean('mxfg_av_formado') || mxfgHoras(p) >= MXFG_HORAS_VETERANO)
}
function mxfgCalouro(p) { let pd = p.persistentData; return pd.getBoolean('mx88_boas_vindas') && !pd.getBoolean('mxfg_av_formado') }
function mxfgFila(s) { try { return JSON.parse('' + s.persistentData.getString('mxfg_fila') || '{}') } catch (x) { return {} } }
function mxfgSalvaFila(s, f) { s.persistentData.putString('mxfg_fila', JSON.stringify(f)) }
function mxfgPagaPadrinho(pad, f) {
  try {
    let n = global.mx60Ponto ? global.mx60Ponto(pad, 30, 'missao') : 0
    mxfgAv(pad, 'rp/padrinho')
    pad.persistentData.putInt('mxfg_formou', pad.persistentData.getInt('mxfg_formou') + 1)
    mxfgCmd(pad.server, `execute at ${pad.username} run playsound minecraft:ui.toast.challenge_complete player ${pad.username} ~ ~ ~ 0.8 1.2`)
    pad.tell(Text.of('✦ Seu afilhado ').color(MXFG_COR).append(Text.of(f.n).aqua()).append(Text.of(' se formou calouro de Ravenhollow. +' + n + ' pontos para a sua casa.').color(MXFG_COR)))
  } catch (x) { console.error('[MAGIX v105 pagar] ' + x) }
}
function mxfgFormar(p) {
  let pd = p.persistentData
  if (pd.getBoolean('mxfg_av_formado')) return
  mxfgMarca(p, 'formado')
  let s = p.server
  mxfgCmd(s, `execute at ${p.username} run particle minecraft:soul ~ ~1 ~ 0.8 1 0.8 0.05 60 force`)
  mxfgVoz(p, '11')
  mxfgDiz(p, 'Você já não precisa de mim. Vá. E volte antes do sino.')
  let pu = '' + pd.getString('mxfg_padrinho')
  if (!pu) return
  let f = { n: mxfgNick(p) }, pad = null
  s.players.forEach(o => { if ('' + o.uuid == pu) pad = o })
  if (pad) mxfgPagaPadrinho(pad, f)
  else { let fila = mxfgFila(s); fila[pu] = f; mxfgSalvaFila(s, fila) }
}
function mxfgAfilhados(s, pu) { try { return JSON.parse('' + s.persistentData.getString('mxfg_af_' + pu) || '[]') } catch (x) { return [] } }

// ---------- ciclo ----------
let mxfgT = 0
ServerEvents.tick(e => {
  let s = e.server
  mxfgT++
  try {
    if (mxfgT % 100 == 7) mxfgAchar(s)
    if (mxfgT % 2 == 0 && mxfgFantasmas.length) mxfgAnimar(s, mxfgT)
    if (mxfgT % 10 == 3 && mxfgFantasmas.length) mxfgAura(s)
    if (mxfgT % 10 == 5) mxfgFio(s)
    if (mxfgT % 100 == 51) mxfgVisitas(s)
    if (mxfgT % 40 == 29) s.players.forEach(p => {
      let pd = p.persistentData
      if (pd.getBoolean('mxfg_pend') && pd.getBoolean('mx88_boas_vindas')) { pd.putBoolean('mxfg_pend', false); mxfgChegou(p) }
    })
  } catch (x) { console.error('[MAGIX v105 tick] ' + x) }
})

// ---------- comandos ----------
ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const lugares = ['escola', 'dormitorio', 'arena', 'portal', 'vila', 'fantasma']
  let menu = p => {
    p.tell(Text.of('✦ Para onde você quer ir?').color(MXFG_COR))
    let t = Text.of('')
    ;[['escola', 'Escola'], ['dormitorio', 'Meu dormitório'], ['arena', 'Arena'], ['portal', 'Portal'], ['vila', 'Vila']].forEach(l => {
      t = t.append(Text.of(' [' + l[1] + ']').aqua().clickRunCommand('/fantasma guiar ' + l[0]))
    })
    p.tell(t)
    let feito = ['conversou', 'escola', 'dormitorio', 'arena', 'portal', 'noite'].filter(k => mxfgTemAv(p, k)).length
    p.tell(Text.of('Primeira Semana em Ravenhollow: ' + feito + '/6' + (mxfgTemAv(p, 'formado') ? ' (formado)' : '')).gray())
    return 1
  }
  e.register(C.literal('fantasma')
    .executes(c => menu(c.source.playerOrException))
    .then(C.literal('parar').executes(c => { let p = c.source.playerOrException; delete mxfgGuia['' + p.uuid]; p.tell(Text.of('As almas se dispersam.').color(MXFG_COR).italic()); return 1 }))
    .then(C.literal('conversar').executes(c => {
      let p = c.source.playerOrException, h = p.level.getDayTime() % 24000
      mxfgVoz(p, h >= 12500 ? '03' : '02')
      if (!mxfgModo(p) && mxfgMarca(p, 'conversou')) p.tell(Text.of('✦ Missão: o Fantasma Guia te encontrou.').color(MXFG_COR))
      if (mxfgGuia['' + p.uuid] && mxfgGuia['' + p.uuid].d == 'fantasma') delete mxfgGuia['' + p.uuid]
      return 1
    }))
    .then(C.literal('ouvir').then(C.argument('fala', A.WORD.create(e)).executes(c => {
      let p = c.source.playerOrException, f = '' + A.WORD.getResult(c, 'fala')
      if (!/^[0-9]{2}$/.test(f)) return 0
      mxfgVoz(p, f); return 1
    })))
    .then(C.literal('guiar').then(C.argument('destino', A.WORD.create(e)).executes(c => {
      return mxfgGuiar(c.source.playerOrException, '' + A.WORD.getResult(c, 'destino'), true)
    })))
  )

  e.register(C.literal('padrinho')
    .executes(c => {
      let p = c.source.playerOrException, pd = p.persistentData, s = c.source.server
      let pad = '' + pd.getString('mxfg_padrinho_n')
      if (pad) p.tell(Text.of('Seu padrinho: ').gray().append(Text.of(pad).aqua()))
      let af = mxfgAfilhados(s, '' + p.uuid)
      if (af.length) p.tell(Text.of('Seus afilhados: ').gray().append(Text.of(af.map(a => a.n + (a.f ? ' (formado)' : '')).join(', ')).aqua()))
      p.tell(Text.of(mxfgVeterano(p) ? 'Você pode apadrinhar calouros da sua casa: /padrinho <nick>' : 'Calouros podem ser apadrinhados por veteranos da mesma casa.').gray())
      return 1
    })
    .then(C.literal('aceitar').then(C.argument('veterano', A.PLAYER.create(e)).executes(c => {
      let p = c.source.playerOrException, v = A.PLAYER.getResult(c, 'veterano'), pd = p.persistentData, s = c.source.server
      if ('' + pd.getString('mxfg_convite') != '' + v.uuid) { p.tell(Text.of('Esse convite não existe ou expirou.').red()); return 0 }
      if (pd.getString('mxfg_padrinho')) { p.tell(Text.of('Você já tem um padrinho.').red()); return 0 }
      pd.putString('mxfg_padrinho', '' + v.uuid); pd.putString('mxfg_padrinho_n', mxfgNick(v)); pd.putString('mxfg_convite', '')
      let af = mxfgAfilhados(s, '' + v.uuid); af.push({ u: '' + p.uuid, n: mxfgNick(p) }); s.persistentData.putString('mxfg_af_' + v.uuid, JSON.stringify(af))
      mxfgMarca(p, 'padrinho')
      mxfgVoz(p, '09')
      p.tell(Text.of('✦ ').color(MXFG_COR).append(Text.of(mxfgNick(v)).aqua()).append(Text.of(' agora é seu padrinho.').color(MXFG_COR)))
      v.tell(Text.of('✦ ').color(MXFG_COR).append(Text.of(mxfgNick(p)).aqua()).append(Text.of(' aceitou ser seu afilhado. Quando ele se formar, sua casa ganha pontos.').color(MXFG_COR)))
      mxfgCmd(s, `execute at ${p.username} run particle minecraft:soul ~ ~1 ~ 0.5 0.7 0.5 0.02 25`)
      return 1
    })))
    .then(C.argument('calouro', A.PLAYER.create(e)).executes(c => {
      let v = c.source.playerOrException, p = A.PLAYER.getResult(c, 'calouro'), s = c.source.server
      if ('' + v.uuid == '' + p.uuid) { v.tell(Text.of('Você não pode apadrinhar a si mesmo.').red()); return 0 }
      if (!mxfgVeterano(v)) { v.tell(Text.of('Só veteranos (' + MXFG_HORAS_VETERANO + ' horas em Magix ou formados no capítulo de calouro) podem apadrinhar.').red()); return 0 }
      if (!mxfgCalouro(p)) { v.tell(Text.of(p.username + ' não é calouro.').red()); return 0 }
      if (p.persistentData.getString('mxfg_padrinho')) { v.tell(Text.of(p.username + ' já tem padrinho.').red()); return 0 }
      let cv = mxfgCasa(v), cp = mxfgCasa(p)
      if (!v.hasPermissions(2) && (!cv || cv != cp)) { v.tell(Text.of('Só dá para apadrinhar calouros da sua casa.').red()); return 0 }
      let ativos = mxfgAfilhados(s, '' + v.uuid).filter(a => !a.f).length
      if (ativos >= MXFG_MAX_AFILHADOS) { v.tell(Text.of('Você já acompanha ' + MXFG_MAX_AFILHADOS + ' calouros. Espere algum se formar.').red()); return 0 }
      p.persistentData.putString('mxfg_convite', '' + v.uuid)
      p.tell(Text.of('✦ ').color(MXFG_COR).append(Text.of(mxfgNick(v)).aqua()).append(Text.of(' quer ser seu padrinho em Ravenhollow. ').color(MXFG_COR))
        .append(Text.of('[Aceitar]').green().clickRunCommand('/padrinho aceitar ' + v.username)))
      v.tell(Text.of('Convite enviado para ' + mxfgNick(p) + '.').gray())
      return 1
    }))
  )

  e.register(C.literal('mxfantasma').requires(s => s.hasPermission(2))
    .then(C.literal('info').executes(c => {
      let s = c.source.server, sp = mxfgSpawn(s); mxfgAchar(s)
      let t = 'spawn ' + Math.round(sp.x) + ' ' + sp.y + ' ' + Math.round(sp.z) + ' | fantasmas: ' + mxfgFantasmas.map(f => Math.round(f.x) + ' ' + Math.round(f.y) + ' ' + Math.round(f.z)).join('; ')
      c.source.sendSuccess(() => Text.of(t), false); console.info('[MAGIX v105] ' + t); return 1
    }))
    .then(C.literal('base').executes(c => {
      let s = c.source.server; mxfgAchar(s)
      mxfgFantasmas.forEach(f => { let pd = f.persistentData; pd.remove('mxfg_y') })
      c.source.sendSuccess(() => Text.of('Altura dos fantasmas recalculada a partir da posição atual (' + mxfgFantasmas.length + ').'), false); return 1
    }))
    .then(C.literal('discord_teste').then(C.argument('alvo', A.PLAYER.create(e)).executes(c => { mxfgDiscord(A.PLAYER.getResult(c, 'alvo')); return 1 })))
    .then(C.literal('chegada').then(C.argument('alvo', A.PLAYER.create(e)).executes(c => { mxfgChegou(A.PLAYER.getResult(c, 'alvo')); return 1 })))
    .then(C.literal('formar').then(C.argument('alvo', A.PLAYER.create(e)).executes(c => { mxfgFormar(A.PLAYER.getResult(c, 'alvo')); return 1 })))
    .then(C.literal('resetar').then(C.argument('alvo', A.PLAYER.create(e)).executes(c => {
      let p = A.PLAYER.getResult(c, 'alvo'), pd = p.persistentData
      ;['conversou', 'escola', 'dormitorio', 'arena', 'portal', 'noite', 'padrinho', 'formado'].forEach(k => { pd.remove('mxfg_av_' + k); mxfgCmd(c.source.server, `advancement revoke ${p.username} only magix:core/guia_${k}`) })
      pd.remove('mxfg_noite'); pd.remove('mxfg_padrinho'); pd.remove('mxfg_padrinho_n'); pd.remove('mxfg_convite')
      c.source.sendSuccess(() => Text.of('Progresso do Fantasma Guia de ' + p.username + ' zerado (as missões do FTB Quests zeram à parte).'), false); return 1
    })))
  )
})
