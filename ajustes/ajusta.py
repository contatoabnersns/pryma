# Mudanças feitas sobre o pryma_site.zip na hora de publicar.
import json, os, re, sys
S = sys.argv[1]; aqui = os.path.dirname(os.path.abspath(__file__))
def ler(p): return open(p, encoding='utf-8').read()
s = ler(S + '/painel.js')
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:80])
    s = s.replace(a, b)
r("'config','kpis'],S={}", "'config','kpis','agenda','pedido'],S={}")
s = re.sub(r'^const GSB=.*$', lambda m: 'const GSB=' + json.dumps(ler(aqui + '/ponte.js'), ensure_ascii=False).replace('<', '\\u003c') + ';', s, flags=re.M)
r(".replace('{SEGREDO}',get('config','ponte')?.segredo||'')", ".replace('{PLANILHA}',planId(get('config','form')?.sheet)||'COLE_O_ID_DA_PLANILHA')")
# formulários
r("['local','Local ou link',T],['pauta'", "['duracao','Duração em minutos','num',{d:60}],['convidar','Convite por e-mail','sel',{o:[['Sim','Mandar para ele'],['Não','Só na minha agenda']]}],['local','Local ou link',T,{h:'Vazio cria um link do Google Meet'}],['pauta'")
r("['hora','Horário','time'],['etapa'", "['hora','Horário','time',{h:'Com horário, vai para a sua agenda'}],['etapa'")
r("['pauta','Pauta',A,{h:'O que você quer tratar'}]", "['pauta','Pauta',A,{h:'O que você quer tratar. Só você vê'}]")
r("['contato','WhatsApp ou e-mail',T],", "['contato','WhatsApp',T],['email','E-mail',T,{h:'Recebe o convite da agenda'}],")
# agenda
r("const quando=e=>fdc(", """const mail_=m=>[m.email,doM(m.id).find(r=>r.email)?.email,m.contato].find(x=>/^\\S+@\\S+\\.\\S+$/.test(x||''))||'';
const ligado=()=>{const v=get('config','ponte')?.visto;return v&&Date.now()-new Date(v)<36e5};
function agd(e){if(e.status!=='Marcado'||e.data<hoje())return'';const m=get('mentorados',e.m),a=get('agenda',e.id),v=a?.evento&&a.data===e.data&&a.hora===e.hora,z=x=>String(x).padStart(2,'0'),nome=String(m?.nome||'').split(/\\s+/)[0],para=m&&e.convidar!=='Não'?mail_(m):'';
 let t='',g='';
 if(!e.hora)t='Coloque um horário para ir à sua agenda.';
 else if(v&&!a.erro)t=a.resposta==='Convidado'?`Na sua agenda. ${nome} ainda não respondeu ao convite.`:a.resposta?`Na sua agenda. Resposta de ${nome}: ${a.resposta.toLowerCase()}.`:'Na sua agenda.';
 else if(ligado())t=a?.erro?'A agenda não aceitou. O painel tenta de novo em 5 minutos.':'Vai para a sua agenda em até 5 minutos.';
 else{const f=new Date(e.data+'T'+e.hora+':00-03:00'),i=d=>d.toISOString().replace(/[-:]|\\.\\d+/g,'');t='A agenda automática ainda não está ligada.';g='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('Encontro PRYMA: Abner e '+m?.nome)+'&dates='+i(f)+'/'+i(new Date(+f+(e.duracao||60)*6e4))+'&location='+encodeURIComponent(e.local||'')+(para?'&add='+encodeURIComponent(para):'')}
 const meet=v&&/^https:\\/\\/meet\\.google\\.com\\//.test(a.meet||'')?a.meet:'',link=v&&/^https:\\/\\/(www|calendar)\\.google\\.com\\//.test(a.link||'')?a.link:'',w=e.hora&&wa(m?.contato),onde=meet||e.local;
 return`<div><p class="sm mut">${esc(t)}${v&&!a.resposta&&e.convidar!=='Não'&&!para?' Falta o e-mail dele na ficha para mandar o convite.':''}</p><div class="row" style="gap:8px;margin-top:8px">${lk(meet,'Entrar no Meet')}${lk(link,'Ver na agenda')}${lk(g,'Pôr na agenda')}${w?lk(w+'?text='+encodeURIComponent(`Oi, ${nome}! Nosso encontro ficou para ${quando(e)}.${onde?(/^https?:/.test(onde)?' O link é este: ':' Vai ser aqui: ')+onde:''}`),'Avisar no WhatsApp'):''}</div></div>`}
function pedido(){const p=get('pedido','atual');return p?`<section class="card hot stack"><div><h2>Aprovar a ligação com o Google</h2><p class="mut" style="max-width:62ch">O script pediu para se ligar a este painel. Aprove só se o código for igual ao que apareceu no script.</p></div><p class="num" style="font-size:34px;letter-spacing:.06em">${esc(p.codigo)}</p><div class="row"><button class="btn" data-aprova="1">O código é igual, aprovar</button><button class="btn g" data-recusa="1">Recusar</button></div></section>`:''}
const quando=e=>fdc(""")
r("""<p>${esc(e.tipo)}${e.local?', '+esc(e.local):''}</p>${e.pauta?`<p class="pre">""", """<p>${esc(e.tipo)}${e.local?', '+esc(e.local):''}</p>${agd(e)}${e.pauta?`<p class="pre">""")
r("""<span class="tag ${e.status==='Marcado'?'h':''}">${esc(e.status)}</span></div>${e.pauta?""", """<span class="tag ${e.status==='Marcado'?'h':''}">${esc(e.status)}</span></div>${agd(e)}${e.pauta?""")
r('<h1 class="sr">Visão geral</h1>', '<h1 class="sr">Visão geral</h1>${pedido()}')
r("${e.local?`\\n\\n${/^https?:/.test(e.local)?'Link: ':'Local: '}${e.local}`:''}", "${(l=>l?`\\n\\n${/^https?:/.test(l)?'Link: ':'Local: '}${l}`:'')(get('agenda',e.id)?.meet||e.local)}")
r("para=r?.email||(/^\\S+@\\S+\\.\\S+$/.test(m.contato||'')?m.contato:'')", "para=m._r?r?.email||'':mail_(m)")
r("if(z.atual){busca();", "if(z.aprova||z.recusa){b.disabled=true;const p=get('pedido','atual');return void grava(async()=>{if(z.aprova)await db.doc('config/ponte').update({segredo:p.segredo,visto:null});await db.doc('pedido/atual').delete()}).then(()=>aviso(z.aprova?'Ligado. Começa em até 5 minutos.':'Pedido recusado'),e=>{b.disabled=false;aviso(falha(e))})}if(z.atual){window.PRYMA_RELE?.();busca();")
r("Tente de novo.'}}if(!F0)desenha()}\nwindow.PRYMA_BUSCA", "Tente de novo.'}}if(!F0&&(!auto||BU.err||BU.msg!=='Nenhuma resposta nova'))desenha()}\nwindow.PRYMA_BUSCA")
# explicação de como ligar
i = s.index("const robo=()=>{"); j = s.index("\n", i)
s = s[:i] + """const robo=()=>{const on=ligado(),ja=get('config','ponte')?.visto;return`${pedido()}<section class="card stack"><div><h2>Formulário, e-mails e agenda</h2><p class="mut" style="max-width:66ch">${on?'Ligado. As respostas chegam aqui, o e-mail de obrigado sai sozinho e os encontros vão para a sua agenda. Tudo em até uns 5 minutos.':ja?'O Google parou de responder. Abra o script e execute a função ligar de novo.':'Um script grátis na sua conta Google traz as respostas, manda o e-mail de obrigado e põe os encontros na sua agenda, com convite e link do Meet.'}</p></div><details class="ml"${on?'':' open'}><summary><b>Como ligar</b></summary><ol class="ls" style="margin:12px 0;padding-left:22px;list-style:decimal"><li>Abra script.new com a conta Google da sua agenda.</li><li>Apague o que estiver lá, cole o script e salve.</li><li>Em Serviços, no menu da esquerda, adicione Google Calendar API.</li><li>No topo, escolha a função <b>ligar</b> e toque em Executar. O Google pede a sua autorização.</li><li>Volte aqui, confira o código e aprove.</li></ol><div class="row"><button class="btn" data-cs="1">Copiar script</button></div><details style="margin-top:14px"><summary class="mut">Ver o script</summary><pre class="txt" id="gs" style="overflow:auto;max-height:380px;white-space:pre;font:13px/1.5 ui-monospace,Menlo,monospace">${esc(GS_())}</pre></details></details></section>`};""" + s[j:]
open(S + '/painel.js', 'w', encoding='utf-8').write(s)
# atualiza sozinho enquanto o painel está aberto
s = ler(S + '/site.js')
r("COLS.forEach(avisa)}finally{lendo=null}", "const antes=velho;velho={};for(const c of COLS){velho[c]=JSON.stringify([...K.get(c)]);if(velho[c]!==antes[c])avisa(c)}}finally{lendo=null}")
r("K.set(c,m);avisa(c)}", "const v=JSON.stringify([...m]);K.set(c,m);if(velho[c]!==v){velho[c]=v;avisa(c)}}")
r("let lendo=null;", "let velho={},lendo=null;")
r("document.addEventListener('visibilitychange',", "window.PRYMA_RELE=()=>carrega().catch(()=>{});setInterval(()=>{if(!document.hidden&&dentro&&COLS&&!q('dialog[open]'))carrega().then(()=>window.PRYMA_BUSCA?.(true),()=>{})},6e4);\ndocument.addEventListener('visibilitychange',")
open(S + '/site.js', 'w', encoding='utf-8').write(s)
# reservas feitas pela página de agendamento
s = ler(S + '/painel.js')
r("'agenda','pedido'],S={}", "'agenda','pedido','reservas'],S={}")
r("const novas=()=>", r"""const LAG='https://contatoabnersns.github.io/pryma/agendar/';
const reservas=()=>{const L=[...S.reservas].filter(x=>x.data>=hoje()).sort((a,b)=>(a.data+a.hora).localeCompare(b.data+b.hora));return L.length?`<section class="card"><h2>Marcaram pelo link</h2><p class="mut sm" style="margin-top:4px">Ainda não têm ficha. Ao cadastrar com este e-mail, o encontro vai para a ficha em até 5 minutos.</p><div style="margin-top:12px">${L.map(x=>`<div class="li" style="flex-wrap:wrap"><span class="dia">${dt(x.data).getDate()}<small>${esc(fd(x.data,{month:'short'}))}</small></span><span style="flex:1 1 180px"><b>${esc(x.nome)}</b><br><span class="mut sm">${esc(x.hora)}, ${esc(x.email)}</span></span>${String(x.meet||'').startsWith('https://meet.google.com/')?lk(x.meet,'Entrar no Meet'):''}<button class="btn" data-cadr="${esc(x.id)}">Cadastrar</button></div>`).join('')}</div></section>`:''};
const novas=()=>""")
r('<section class="card"><h2>Próximos encontros</h2>', '<section class="card"><div class="row sp"><h2>Próximos encontros</h2><div class="row"><a class="lnk" style="display:inline-flex;align-items:center;color:inherit" id="lkag" target="_blank" rel="noopener" href="${LAG}">Abrir agendamento</a><button class="btn" data-lag="1">Copiar link</button></div></div>')
r("</div></section></div>${faixa()}</div>`}", "</div></section></div>${reservas()}${faixa()}</div>`}")
r("if(z.cs)return copiar(", "if(z.lag)return copiar(LAG,'lkag');if(z.cadr){const x=get('reservas',z.cadr);return abre('mentorado',{},{nome:x.nome,email:x.email,inicio:hoje()})}if(z.cs)return copiar(")
open(S + '/painel.js', 'w', encoding='utf-8').write(s)
# página pública de agendamento, com a trava de script calculada aqui
import base64, hashlib
h = ler(aqui + '/agendar.html')
js = re.search(r'<script>(.*?)</script>', h, re.S).group(1)
h = h.replace('{TRAVA}', base64.b64encode(hashlib.sha256(js.encode()).digest()).decode())
h = h.replace('{TRACO}', re.search(r' d="([^"]+)"', ler(S + '/icone.svg')).group(1))
os.makedirs(S + '/agendar', exist_ok=True)
open(S + '/agendar/index.html', 'w', encoding='utf-8').write(h)
