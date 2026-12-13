// MAGIX v100 (Claude, 13/12/2026): Tranca de baús. Só quem colocou abre ou quebra.
// Pedido do usuário (13/12): "o baú colocado no mundo só pode ser aberto por quem colocou, pra não ter roubo".
// Como funciona:
// - Ao colocar em SOBREVIVÊNCIA qualquer bloco com inventário (baú, barril, shulker, baús/gaveteiros de mods,
//   fornalha...), o dono é gravado no próprio bloco (ForgeData do block entity: mx100_dono / mx100_nome).
//   Jogador comum tranca em sobrevivência E criativo. Só a STAFF em criativo não tranca (lojas e baús públicos).
//   (v100b 13/12: antes nenhum criativo trancava)
// - Só o dono, os amigos que ele liberar e a staff (tag magix_admin ou OP nível 2) abrem ou quebram.
// - Carry On também respeita (ele pergunta "pode quebrar?" antes de pegar o bloco).
// - Bloqueia o truque do funil embaixo do baú alheio e o baú duplo grudado no baú alheio.
// - Blocos que já existiam (lojas, baús da staff, baús de estrutura/Lootr) continuam públicos: não têm dono.
// - Os baús arcanos do lobby são entidades (kubejs:bau_magix), não blocos: não são afetados.
// Comandos (olhando para o bloco, até 6 blocos):
//   /bau info                   mostra o dono e os amigos
//   /bau amigo <nick>           libera esse baú para um amigo      /bau tirar <nick>  tira o amigo
//   /bau publico                deixa público (dono ou staff)      /bau trancar       tranca para si (só se não tiver dono)
//   /bau dono <nick>            (staff) passa o baú para outro jogador
//   /bau trancar só funciona em bloco sem dono e fora do raio do spawn guardado pelo v98 (lojas e baús públicos ficam livres).

// Blocos com inventário que NÃO devem trancar (têm dono próprio ou são de uso comum):
let MX100_LIVRES_MOD = ['lightmanscurrency', 'easy_npc', 'waystones', 'ftbquests', 'lootr']
let MX100_LIVRES_ID = ['minecraft:lectern', 'minecraft:jukebox', 'minecraft:campfire', 'minecraft:soul_campfire',
  'minecraft:decorated_pot', 'minecraft:chiseled_bookshelf', 'minecraft:beehive', 'minecraft:bee_nest']

let MX100_Container = Java.loadClass('net.minecraft.world.Container')
let MX100_Caps = null
try { MX100_Caps = Java.loadClass('net.minecraftforge.common.capabilities.ForgeCapabilities') } catch (x) { }

function mx100Staff(p) {
  try { if (p.tags.contains('magix_admin')) return true } catch (x) { }
  try { return p.hasPermissions(2) } catch (x) { return false }
}
function mx100Pd(be) { try { return be.getPersistentData() } catch (x) { try { return be.persistentData } catch (y) { return null } } }
function mx100Dono(block) {
  let be = block.entity
  if (!be) return null
  let pd = mx100Pd(be)
  if (!pd || !pd.contains('mx100_dono')) return null
  return { uuid: pd.getString('mx100_dono'), nome: pd.getString('mx100_nome'), amigos: pd.getString('mx100_amigos'), pd: pd, be: be }
}
function mx100PodeUsar(p, d) {
  if (!d) return true
  if (d.uuid == ('' + p.uuid)) return true
  if (mx100Staff(p)) return true
  let am = ('' + d.amigos).toLowerCase().split(',')
  return am.indexOf(('' + p.username).toLowerCase()) >= 0
}
function mx100TemInventario(block) {
  let id = '' + block.id
  if (MX100_LIVRES_ID.indexOf(id) >= 0) return false
  if (MX100_LIVRES_MOD.indexOf(id.split(':')[0]) >= 0) return false
  let be = block.entity
  if (!be) return false
  if (be instanceof MX100_Container) return true
  try { if (MX100_Caps && be.getCapability(MX100_Caps.ITEM_HANDLER).isPresent()) return true } catch (x) { }
  return false
}
function mx100Gravar(be, pd, p) {
  pd.putString('mx100_dono', '' + p.uuid)
  pd.putString('mx100_nome', '' + p.username)
  try { be.setChanged() } catch (x) { }
}
function mx100Aviso(p, d) {
  p.setStatusMessage(Text.of('🔒 Este baú é de ' + d.nome + '.').color(0xD05050))
}
function mx100Vizinhos(block) { return [block.north, block.south, block.east, block.west] }

// Colocar: tranca para quem colocou (1 tick depois, para o Carry On e mods que criam o block entity depois)
BlockEvents.placed(e => {
  let p = e.entity
  if (!p || !p.isPlayer()) return
  let block = e.block
  let id = '' + block.id
  // Funil (ou funil de carrinho não dá: fica de aviso) puxando de baú alheio em cima
  if (id == 'minecraft:hopper') {
    let d = mx100Dono(block.up)
    if (d && !mx100PodeUsar(p, d)) { mx100Aviso(p, d); e.cancel(); return }
  }
  // Baú duplo grudado no baú de outra pessoa
  let vizAlheio = null
  mx100Vizinhos(block).forEach(v => {
    if (vizAlheio || ('' + v.id) != id) return
    let d = mx100Dono(v)
    if (d && !mx100PodeUsar(p, d)) vizAlheio = d
  })
  if (vizAlheio) { mx100Aviso(p, vizAlheio); e.cancel(); return }
  if (p.isSpectator() || (p.isCreative() && mx100Staff(p))) return // staff em criativo monta baús públicos
  let s = e.server, lvl = block.level, pos = block.pos
  s.scheduleInTicks(1, () => {
    let b = lvl.getBlock(pos)
    if (!mx100TemInventario(b)) return
    let be = b.entity, pd = mx100Pd(be)
    if (!pd || pd.contains('mx100_dono')) return // Carry On devolve o NBT com o dono original
    mx100Gravar(be, pd, p)
    p.setStatusMessage(Text.of('🔒 Trancado para você. Use /bau amigo <nick> para liberar a alguém.').color(0x7FBF7F))
  })
})

// Abrir / usar
BlockEvents.rightClicked(e => {
  let p = e.player
  if (!p) return
  let d = mx100Dono(e.block)
  if (!d || mx100PodeUsar(p, d)) {
    if (d && d.uuid != ('' + p.uuid) && mx100Staff(p) && ('' + e.hand) == 'MAIN_HAND')
      p.setStatusMessage(Text.of('Aberto como staff (dono: ' + d.nome + ').').color(0xC0A040))
    return
  }
  if (('' + e.hand) == 'MAIN_HAND') mx100Aviso(p, d)
  e.cancel()
})

// Quebrar (e Carry On)
BlockEvents.broken(e => {
  let p = e.player
  if (!p) return
  let d = mx100Dono(e.block)
  if (!d || mx100PodeUsar(p, d)) return
  mx100Aviso(p, d)
  e.cancel()
})

ServerEvents.commandRegistry(event => {
  let C = event.commands
  let Str = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
  function alvo(ctx) {
    let p = ctx.source.playerOrException
    let hit = p.rayTrace(6, false)
    let b = hit && hit.block
    if (!b || !mx100TemInventario(b)) { p.tell(Text.of('Olhe para um baú (ou bloco com inventário) a até 6 blocos.').gray()); return null }
    return { p: p, b: b, d: mx100Dono(b) }
  }
  function soDono(a) {
    if (!a.d) { a.p.tell(Text.of('Este bloco não tem dono (é público).').gray()); return false }
    if (a.d.uuid != ('' + a.p.uuid) && !mx100Staff(a.p)) { a.p.tell(Text.of('Só o dono (' + a.d.nome + ') pode mexer nisso.').red()); return false }
    return true
  }
  event.register(C.literal('bau')
    .then(C.literal('info').executes(ctx => {
      let a = alvo(ctx); if (!a) return 0
      if (!a.d) a.p.tell(Text.of('Público: qualquer um abre.').gray())
      else a.p.tell(Text.of('🔒 Dono: ' + a.d.nome + (a.d.amigos ? ' | amigos: ' + a.d.amigos : '')).gold())
      return 1
    }))
    .then(C.literal('amigo').then(C.argument('nick', Str.word()).executes(ctx => {
      let a = alvo(ctx); if (!a || !soDono(a)) return 0
      let n = '' + Str.getString(ctx, 'nick')
      let l = a.d.amigos ? ('' + a.d.amigos).split(',') : []
      if (l.map(x => x.toLowerCase()).indexOf(n.toLowerCase()) < 0) l.push(n)
      a.d.pd.putString('mx100_amigos', l.join(','))
      try { a.d.be.setChanged() } catch (x) { }
      a.p.tell(Text.of('✔ ' + n + ' agora pode abrir este baú.').green())
      return 1
    })))
    .then(C.literal('tirar').then(C.argument('nick', Str.word()).executes(ctx => {
      let a = alvo(ctx); if (!a || !soDono(a)) return 0
      let n = ('' + Str.getString(ctx, 'nick')).toLowerCase()
      let l = a.d.amigos ? ('' + a.d.amigos).split(',').filter(x => x.toLowerCase() != n) : []
      a.d.pd.putString('mx100_amigos', l.join(','))
      try { a.d.be.setChanged() } catch (x) { }
      a.p.tell(Text.of('✔ Removido.').green())
      return 1
    })))
    .then(C.literal('publico').executes(ctx => {
      let a = alvo(ctx); if (!a || !soDono(a)) return 0
      ;['mx100_dono', 'mx100_nome', 'mx100_amigos'].forEach(k => a.d.pd.remove(k))
      try { a.d.be.setChanged() } catch (x) { }
      a.p.tell(Text.of('🔓 Agora é público.').yellow())
      return 1
    }))
    .then(C.literal('trancar').executes(ctx => {
      let a = alvo(ctx); if (!a) return 0
      if (a.d) { a.p.tell(Text.of('Já tem dono: ' + a.d.nome).gray()); return 0 }
      if (!mx100Staff(a.p)) {
        let s = ctx.source.server, pd = s.persistentData
        let cx = pd.contains('mx98_cx') ? pd.getInt('mx98_cx') : 253, cz = pd.contains('mx98_cz') ? pd.getInt('mx98_cz') : -178
        let r = pd.getInt('mx98_raio') > 0 ? pd.getInt('mx98_raio') : 160
        let dx = a.b.x - cx, dz = a.b.z - cz
        if (('' + a.b.level.dimension) == 'minecraft:overworld' && dx * dx + dz * dz <= r * r) {
          a.p.tell(Text.of('Perto da escola só a staff tranca baús sem dono (lojas e baús públicos).').red()); return 0
        }
      }
      let be = a.b.entity, pd = mx100Pd(be)
      mx100Gravar(be, pd, a.p)
      a.p.tell(Text.of('🔒 Trancado para você.').green())
      return 1
    }))
    .then(C.literal('dono').requires(x => x.hasPermission(2)).then(C.argument('nick', Str.word()).executes(ctx => {
      let a = alvo(ctx); if (!a) return 0
      let alvoP = ctx.source.server.getPlayer(Str.getString(ctx, 'nick'))
      if (!alvoP) { a.p.tell(Text.of('Jogador precisa estar online.').red()); return 0 }
      let be = a.b.entity, pd = mx100Pd(be)
      mx100Gravar(be, pd, alvoP)
      a.p.tell(Text.of('✔ Dono agora: ' + alvoP.username).green())
      return 1
    })))
  )
})
