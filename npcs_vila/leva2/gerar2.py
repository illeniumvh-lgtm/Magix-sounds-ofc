import json, hashlib, uuid, struct, re, os, sys, shutil
D = json.load(open(sys.argv[2]))
OUT = sys.argv[1]
SO = sys.argv[3].split(',') if len(sys.argv)>3 else None
RONDA_EXTRA = {'peach':20,'joe':20}
PRECOS = json.load(open('/tmp/vila2/precos.json'))
def limpa(t): return re.sub(r'\[[^\]]*\]\s*','',t).strip()
UP = '/mnt/user-data/uploads'
FLORES = ['white','orange','magenta','light_blue','yellow','lime','pink','gray','light_gray','cyan','purple','blue','brown','green','red','black']
LES = [["botania:%s_mystical_flower"%c,2,None,"copper",3] for c in FLORES] + [
 ["minecraft:bone_meal",8,None,"copper",2],["minecraft:oak_sapling",2,None,"copper",2],["minecraft:birch_sapling",2,None,"copper",2],
 ["minecraft:spruce_sapling",2,None,"copper",2],["minecraft:wheat_seeds",16,None,"copper",1],["minecraft:flower_pot",2,None,"copper",2],
 ["minecraft:composter",1,None,"copper",4],["minecraft:iron_hoe",1,None,"iron",1],["minecraft:shears",1,None,"copper",6],["minecraft:dirt",16,None,"copper",2]]

def q(s): return '"' + s.replace('\\','\\\\').replace('"','\\"') + '"'
def nuuid(name):
    h = bytearray(hashlib.md5(name.encode()).digest()); h[6]=(h[6]&0x0f)|0x30; h[8]=(h[8]&0x3f)|0x80
    return uuid.UUID(bytes=bytes(h))
def intarr(u):
    return '[I;' + ','.join(str(x) for x in struct.unpack('>4i', u.bytes)) + ']'
def snd(key, code):
    return 'magix:vila.%s.%s' % (key, code.split('-')[1])
def voz(key, code):
    return [{'Cmd':'/mxvila %s %s' % (key, code.split('-')[1]),'ExecAsUser':Raw('1b'),'PermLevel':0,'Type':'COMMAND'}]
def S(v, ind=0):
    p = '  '*ind
    if isinstance(v, dict):
        return '{\n' + ',\n'.join(p+'  '+k+':'+S(x, ind+1) for k,x in v.items()) + '\n'+p+'}'
    if isinstance(v, list):
        return '[' + ','.join(S(x, ind+1) for x in v) + ']'
    if isinstance(v, Raw): return v.s
    if isinstance(v, str): return q(v)
    if isinstance(v, bool): return '1b' if v else '0b'
    if isinstance(v, int): return str(v)
    if isinstance(v, float): return repr(v)+'d'
    raise TypeError(v)
class Raw:
    def __init__(s, x): s.s = x
def btn(label, name, actions): return {'Actions':actions,'Label':label,'Name':name}
def dlg(label, name, text, buttons, cond=None, prio=None):
    text = limpa(text)
    d = {}
    if buttons: d['Buttons'] = buttons
    if cond: d['Conditions'] = cond
    d['Label'] = label; d['Name'] = name
    if prio is not None: d['Priority'] = prio
    d['Texts'] = [{'Text': text}]
    return d
def go(label): return {'Cmd':label,'Type':'OPEN_NAMED_DIALOG'}

def coin(c, n): return {'Count':Raw('%db'%n),'id':'lightmanscurrency:coin_'+c}
def item(i, n, pot, nome=None):
    d = {'Count':Raw('%db'%n),'id':i}
    if pot: d['tag'] = {'Potion':pot}
    if nome: d.setdefault('tag', {})['display'] = {'Name':json.dumps({'text':nome,'italic':False,'color':'gold'}, ensure_ascii=False)}
    return d

total = []
for key, n in D.items():
    if SO and key not in SO: continue
    EX = n.get('extra', {})
    if key in PRECOS: n['itens'] = PRECOS[key]
    dialogs = []; menu = []
    cor = n['cor']; nome = n['nome']
    curto = nome if nome.startswith('Dona ') else nome.replace('Srta. ','').replace('Sr. ','').split()[0]
    if 'loja' in n:
        b, code, txt = n['loja']
        menu.append(btn('loja', b, voz(key, code) + [{'Type':'CLOSE_DIALOG'},
            {'Msg':{'T':Raw('4b'),'Texts':['<%s>%s:</%s> %s' % (cor, curto, cor, limpa(txt))]},'Type':'MESSAGE'},
            {'ExecAsUser':Raw('1b'),'PermLevel':0,'Type':'OPEN_TRADING_SCREEN'}]))
        total.append((code, txt))
    def resposta(label, item_, depth=0):
        pergunta, code, txt = item_[0], item_[1], item_[2]
        total.append((code, txt))
        bts = []
        if len(item_) > 3:
            subs = item_[3] if isinstance(item_[3][0], list) else [item_[3]]
            for j, sub in enumerate(subs):
                sl = label + ('_mais' if len(subs) == 1 else '_op%d' % (j+1))
                bts.append(btn('b_'+sl, sub[0], voz(key, sub[1]) + [go(sl)]))
                resposta(sl, sub, depth+1)
        bts.append(btn('b_voltar', 'Voltar', [go('menu')]))
        t2 = txt + (' (' + EX[code] + ')' if code in EX else '')
        dialogs.append(dlg(label, pergunta[:30], t2, bts))
        return code
    for i, c in enumerate(n['conversa'], 1):
        lab = 'conversa_%d' % i
        resposta(lab, c)
        menu.append(btn('b_'+lab, c[0], voz(key, c[1]) + [go(lab)]))
    pistas = n['pistas']
    if 'fofoca' in n:
        b, code, txt = n['fofoca']; total.append((code, txt))
        dialogs.append(dlg('fofoca', 'Fofoca', txt, [btn('b_conta', 'Conta!', voz(key, pistas[0][0]) + [go('pista_1')]), btn('b_voltar','Voltar',[go('menu')])]))
        menu.insert(1, btn('b_fofoca', b, voz(key, code) + [go('fofoca')]))
    else:
        menu.append(btn('b_boato', 'Ouviu algum boato por aí?', voz(key, pistas[0][0]) + [go('pista_1')]))
    for i, (code, txt) in enumerate(pistas, 1):
        total.append((code, txt))
        bts = []
        if i < len(pistas):
            bts.append(btn('b_mais', 'E o que mais?', voz(key, pistas[i][0]) + [go('pista_%d' % (i+1))]))
        bts.append(btn('b_voltar', 'Voltar', [go('menu')]))
        dialogs.append(dlg('pista_%d' % i, 'Boato %d' % i, txt + (' (' + EX[code] + ')' if code in EX else ''), bts))
    code, txt = n['tchau']; total.append((code, txt))
    menu.append(btn('b_tchau', 'Tchau', voz(key, code) + [{'Type':'CLOSE_DIALOG'},
        {'Msg':{'T':Raw('4b'),'Texts':['<%s>%s:</%s> %s' % (cor, curto, cor, limpa(txt))]},'Type':'MESSAGE'}]))
    (c1, t1), (c2, t2) = n['ola'], n['ola_noite']
    total += [(c1, t1), (c2, t2)]
    noite = [{'Operation':'GREATER_THAN_OR_EQUALS','Type':'TIME_OF_DAY','Value':13000}]
    dia = [{'Operation':'LESS_THAN','Type':'TIME_OF_DAY','Value':13000}]
    dialogs = [dlg('ola_noite','Saudação (noite)', t2, menu, noite, 30),
               dlg('default','Saudação', t1, menu, [{'Type':'FALLBACK'}], 10),
               dlg('menu','Menu','Mais alguma coisa?', menu)] + dialogs
    itens = LES if n.get('itens') == 'LESLEY' else n.get('itens')
    skinfile = 'magix_vila_%s.png' % key
    ronda = n.get('ronda') or RONDA_EXTRA.get(key)
    su = nuuid(skinfile)
    data = {
      'ActionData':{'ActionEventSet':{'ON_INTERACTION':[
          {'ConditionDataSet':{'ConditionDataSet':noite},'Cmd':'/mxvila %s %s' % (key, c2.split('-')[1]),'ExecAsUser':Raw('1b'),'PermLevel':0,'Type':'COMMAND'},
          {'ConditionDataSet':{'ConditionDataSet':dia},'Cmd':'/mxvila %s %s' % (key, c1.split('-')[1]),'ExecAsUser':Raw('1b'),'PermLevel':0,'Type':'COMMAND'},
          {'Type':'OPEN_DEFAULT_DIALOG'}]}},
      'Attributes':[{'Base':0.5,'Name':'minecraft:generic.movement_speed'}],
      'CustomName':Raw("'" + json.dumps({'color':cor,'text':nome}, ensure_ascii=False) + "'"),
      'DialogData':{'DialogDataSet':dialogs,'Type':'CUSTOM'},
      'EasyNPCVersion':3,
      'EntityAttribute':({'IsInvulnerable':Raw('1b'),'CanOpenDoor':Raw('0b'),'CanPassDoor':Raw('0b'),'CanCloseDoor':Raw('0b')} if ronda else {'IsInvulnerable':Raw('1b'),'CanOpenDoor':Raw('1b'),'CanPassDoor':Raw('1b'),'CanCloseDoor':Raw('1b')}),
      'Invulnerable':Raw('1b'),
      'ObjectiveData':{'ObjectiveDataSet':[{'Type':'LOOK_AT_PLAYER'},{'Type':'LOOK_AT_RESET'}]},
      'PersistenceRequired':Raw('1b'),
      'SkinData':{'Type':'CUSTOM','UUID':Raw(intarr(su))},
      'Tags':['mx_npc','mx_vila','mx_vila_'+key] + (['mx_ronda_%d' % ronda] if ronda else []),
      'CustomNameVisible':Raw('1b'),
    }
    if itens:
        rec = []
        for it in itens:
            i_, qty, pot, c, price = it[:5]; nome_ = it[5] if len(it) > 5 else None
            rec.append({'buy':coin(c, price),'buyB':{'Count':Raw('-1b'),'id':'minecraft:air'},'demand':0,'maxUses':99999,
                        'priceMultiplier':Raw('0.0f'),'rewardExp':Raw('0b'),'sell':item(i_, qty, pot, nome_),'specialPrice':0,'uses':0,'xp':0})
        data['Offers'] = {'Inventory':{},'Recipes':{'Recipes':rec}}
        data['TradingData'] = {'TradingDataSet':{'LastReset':Raw('0L'),'Type':'BASIC'}}
    data['id'] = 'easy_npc:' + n['modelo']
    preset = {'PresetMetadata':{'author':'MAGIX','access':'RESTRICTED','category':'MAGIX Vila','description':nome,'entityTypeId':'easy_npc:'+n['modelo'],
              'name':nome,'version':'1.0.0'},'data':data}
    os.makedirs('%s/config/easy_npc/preset/%s' % (OUT, n['modelo']), exist_ok=True)
    open('%s/config/easy_npc/preset/%s/magix_vila_%s.npc.snbt' % (OUT, n['modelo'], key), 'w').write(S(preset) + '\n')
    sd = '%s/config/easy_npc/skin/%s' % (OUT, n['modelo']); os.makedirs(sd, exist_ok=True)
    src = [f for f in os.listdir(UP) if f.startswith(n['skin'])]
    if src: shutil.copy(os.path.join(UP, src[0]), os.path.join(sd, skinfile))
    print(key, su)
json.dump(sorted(set(total)), open('%s/falas_lista.json' % OUT,'w'), ensure_ascii=False, indent=0)
print(len(set(total)), 'falas')
