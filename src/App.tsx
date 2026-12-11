import { useEffect, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { ArrowLeftRight, CalendarCheck2, CalendarDays, ChartNoAxesColumn, CheckCheck, ChevronRight, CircleHelp, ClipboardList, Compass, ExternalLink, LayoutDashboard, Menu, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { createSeed, DEMO_MILITAR_ID, type AppData } from './domain';
import { DEMO_EVENT_IMAGE, listEventImages, saveEventImage, type EventImageLibrary } from './event-images';
import { readData, persistData } from './storage';
import { Badge, Button, Modal, Notice } from './ui';
import { tokens } from './theme.stylex';
import Opportunities from './Opportunities';
import Manager from './Manager';
import AcoTransparency from './AcoTransparency';

type Role = 'militar' | 'gestor';
type View = 'opportunities' | 'registrations';

export default function App() {
  const [initial] = useState(readData);
  const [data, setData] = useState(initial.data);
  const [eventImages, setEventImages] = useState([DEMO_EVENT_IMAGE]);
  const [imageLibraryStatus, setImageLibraryStatus] = useState<EventImageLibrary['status']>('loading');
  const [role, setRole] = useState<Role>('militar');
  const [view, setView] = useState<View>('opportunities');
  const [showTransparency, setShowTransparency] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const [reset, setReset] = useState(false);
  const [createRequested, setCreateRequested] = useState(0);
  const [message, setMessage] = useState('');
  const [storageWarning, setStorageWarning] = useState(initial.warning);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const me = data.militares.find(m=>m.id === DEMO_MILITAR_ID) ?? data.militares[0];
  const applicationCount = data.inscricoes.filter(i=>i.militarId === DEMO_MILITAR_ID).length;
  const currentLabel = showTransparency ? 'Transparência de ACOs' : role === 'gestor' ? 'Gestão de escalas' : view === 'opportunities' ? 'Oportunidades' : 'Minhas inscrições';

  useEffect(()=>{
    if (!persistData(data)) setStorageWarning('Não foi possível salvar neste navegador. Suas alterações ficarão disponíveis apenas nesta sessão.');
  },[data]);
  useEffect(()=>()=>{if(toastTimer.current) clearTimeout(toastTimer.current);},[]);
  useEffect(() => {
    let active = true;
    listEventImages().then((images) => {
      if (!active) return;
      setEventImages([DEMO_EVENT_IMAGE, ...images]);
      setImageLibraryStatus('ready');
    }, () => { if (active) setImageLibraryStatus('unavailable'); });
    return () => { active = false; };
  }, []);

  const imageLibrary: EventImageLibrary = {
    images: eventImages,
    status: imageLibraryStatus,
    upload: async (file, title) => {
      const image = await saveEventImage(file, title);
      setEventImages((previous) => [...previous, image]);
      return image;
    },
  };

  function notify(nextMessage:string) {
    setMessage(nextMessage);
    if(toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(()=>setMessage(''),9000);
  }
  function update(nextData:AppData, nextMessage:string) { setData(nextData); notify(nextMessage); }
  function navigateArea(transparency: boolean) {
    setShowTransparency(transparency);
    setMobileMenu(false);
    window.scrollTo({ top: 0 });
  }

  function navigate(nextView: View) {
    setView(nextView);
    navigateArea(false);
  }

  function changeRole(next:Role) { setRole(next); setMobileMenu(false); window.scrollTo({top:0}); }

  const navigation = <>
    <div {...stylex.props(s.navSectionLabel)}>ESPAÇO DO {role === 'militar' ? 'MILITAR' : 'GESTOR'}</div>
    {role === 'militar' ? <>
      <button aria-current={!showTransparency && view === 'opportunities' ? 'page' : undefined} onClick={() => navigate('opportunities')} {...stylex.props(s.navItem, !showTransparency && view === 'opportunities' && s.navActive)}>
        <Compass size={18} /><span>Oportunidades</span>
        {!showTransparency && view === 'opportunities' && <span {...stylex.props(s.activeDot)} />}
      </button>
      <button aria-current={!showTransparency && view === 'registrations' ? 'page' : undefined} onClick={() => navigate('registrations')} {...stylex.props(s.navItem, !showTransparency && view === 'registrations' && s.navActive)}>
        <CalendarCheck2 size={18} /><span>Minhas inscrições</span><span {...stylex.props(s.navCount)}>{applicationCount}</span>
      </button>
    </> : <>
      <button aria-current={!showTransparency ? 'page' : undefined} onClick={() => navigateArea(false)} {...stylex.props(s.navItem, !showTransparency && s.navActive)}>
        <LayoutDashboard size={18} /><span>Gestão de escalas</span>
        {!showTransparency && <span {...stylex.props(s.activeDot)} />}
      </button>
      <button onClick={() => { navigateArea(false); setCreateRequested(n => n + 1); }} {...stylex.props(s.navItem)}>
        <ClipboardList size={18} /><span>Cadastrar extra</span>
      </button>
    </>}
    <button aria-current={showTransparency ? 'page' : undefined} onClick={() => navigateArea(true)} {...stylex.props(s.navItem, showTransparency && s.navActive)}>
      <ChartNoAxesColumn size={18} /><span>Transparência de ACOs</span>
      {showTransparency && <span {...stylex.props(s.activeDot)} />}
    </button>
    <div {...stylex.props(s.navRule)}/><div {...stylex.props(s.navSectionLabel)}>SUPORTE</div><button onClick={()=>{setHelp(true);setMobileMenu(false);}} {...stylex.props(s.navItem)}><CircleHelp size={18}/><span>Como funciona</span><ExternalLink size={12}/></button>
  </>;
  return <div {...stylex.props(s.app)}>
    <a href="#main-content" {...stylex.props(s.skipLink)}>Ir para o conteúdo</a>
    <aside {...stylex.props(s.sidebar)} aria-label="Navegação principal">
      <div {...stylex.props(s.brand)}><div {...stylex.props(s.crestFrame)}><img src="/brasao-pmto.jpg" alt="Brasão da Polícia Militar do Tocantins" {...stylex.props(s.crest)}/></div><div><div {...stylex.props(s.brandName)}>Escalas<span {...stylex.props(s.brandAccent)}>Extras</span></div><div {...stylex.props(s.brandCaption)}>POLÍCIA MILITAR · TOCANTINS</div></div></div>
      <div {...stylex.props(s.unit)}><div {...stylex.props(s.unitIcon)}><ShieldCheck size={17}/></div><div><strong {...stylex.props(s.unitTitle)}>8º Batalhão</strong><span {...stylex.props(s.unitSubtitle)}>Serra do Estrondo</span></div><span {...stylex.props(s.unitDot)}/></div>
      <nav {...stylex.props(s.nav)}>{navigation}</nav>
      <div {...stylex.props(s.sidebarBottom)}><div {...stylex.props(s.demoCard)}><span {...stylex.props(s.demoEyebrow)}><span {...stylex.props(s.yellowDot)}/> AMBIENTE DE DEMONSTRAÇÃO</span><p {...stylex.props(s.demoText)}>Explore os dois perfis e acompanhe todo o fluxo da escala.</p><button onClick={()=>setReset(true)} {...stylex.props(s.resetButton)}><RotateCcw size={12}/> Restaurar demonstração</button></div><div {...stylex.props(s.sidebarFooter)}><span>PMTO · 8º BPM</span><span>Protótipo v1.0</span></div></div>
    </aside>

    <div {...stylex.props(s.workspace)}>
      <header {...stylex.props(s.topbar)}><div {...stylex.props(s.breadcrumb)}><button onClick={()=>setMobileMenu(true)} aria-label="Abrir navegação" {...stylex.props(s.mobileMenu)}><Menu size={21}/></button><span {...stylex.props(s.crumbIcon)}><LayoutDashboard size={15}/></span><span {...stylex.props(s.crumbUnit)}>8º BPM</span><ChevronRight size={13} {...stylex.props(s.crumbChevron)}/><strong {...stylex.props(s.crumbCurrent)}>{currentLabel}</strong></div><div {...stylex.props(s.topbarRight)}><div {...stylex.props(s.roleBox)}><span {...stylex.props(s.roleCaption)}><ArrowLeftRight size={11}/> VISUALIZAR COMO</span><div role="group" aria-label="Perfil de demonstração" {...stylex.props(s.roleSwitch)}><button aria-pressed={role==='militar'} onClick={()=>changeRole('militar')} {...stylex.props(s.roleButton,role==='militar' && s.roleActive)}>Militar</button><button aria-pressed={role==='gestor'} onClick={()=>changeRole('gestor')} {...stylex.props(s.roleButton,role==='gestor' && s.roleActive)}>Gestor</button></div></div><div {...stylex.props(s.profile)}><div {...stylex.props(s.avatar)}>{role === 'militar' ? me?.initials : 'GE'}</div><div {...stylex.props(s.profileText)}><strong>{role === 'militar' ? `${me?.graduacao} ${me?.nome.split(' ')[0]}` : 'Gestor de escalas'}</strong><span>{role === 'militar' ? 'Militar · 8º BPM' : 'Administração · 8º BPM'}</span></div></div></div></header>
      <main id="main-content" ref={mainRef} tabIndex={-1} {...stylex.props(s.main)}>
        {storageWarning && <div {...stylex.props(s.storageNotice)}><Notice tone="amber">{storageWarning}</Notice></div>}
        <div {...stylex.props(s.mainGreeting)}><span>{role === 'militar' ? `Olá, ${me?.graduacao} ${me?.nome.split(' ')[0]}` : 'Visão do gestor'} <span {...stylex.props(s.greetingDot)}>·</span> <span {...stylex.props(s.greetingDescription)}>{role === 'militar' ? 'Bom ter você por aqui.' : 'Organize as próximas missões.'}</span></span><span {...stylex.props(s.today)}><CalendarDays size={13}/>{new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric',timeZone:'America/Araguaina'})}</span></div>
        <div hidden={showTransparency}>
          {role === 'militar'
            ? <Opportunities key={resetVersion} data={data} eventImages={eventImages} onChange={update} onNotify={notify} view={view} onNavigate={navigate} />
            : <Manager data={data} imageLibrary={imageLibrary} onChange={update} onNotify={notify} createRequested={createRequested} />}
        </div>
        {showTransparency && <AcoTransparency data={data} role={role} />}
        <footer {...stylex.props(s.mainFooter)}><span>Polícia Militar do Tocantins <span {...stylex.props(s.footerDot)}>·</span> 8º Batalhão</span><span>Dados fictícios para demonstração</span></footer>
      </main>
    </div>

    <Modal open={mobileMenu} onOpenChange={setMobileMenu} title="Escalas Extras" description="PMTO · 8º BPM"><nav>{navigation}</nav><Button variant="ghost" onClick={()=>{setReset(true);setMobileMenu(false);}}><RotateCcw size={14}/>Restaurar demonstração</Button></Modal>
    <Modal open={help} onOpenChange={setHelp} title="Uma escala, dois perfis" description="Este é um protótipo com dados fictícios, salvos somente neste navegador." footer={<Button onClick={()=>setHelp(false)}>Entendi<CheckCheck size={16}/></Button>}><div {...stylex.props(s.helpContent)}><div><Badge tone="blue">MILITAR</Badge><h3 {...stylex.props(s.helpTitle)}>Escolha onde quer atuar</h3><p>Explore as oportunidades, filtre por município e horário e registre seu interesse em quantas extras desejar. Em “Minhas inscrições”, acompanhe o resultado da seleção.</p></div><div><Badge tone="green">GESTOR</Badge><h3 {...stylex.props(s.helpTitle)}>Monte a próxima escala</h3><p>Cadastre ACOs de 6h ou 12h, ou oportunidades com diárias. Selecione os voluntários e finalize a escala. O sistema verifica vagas e horários conflitantes.</p></div><Notice tone="amber">Inscrição não garante vaga. Você pode se candidatar a horários coincidentes, mas só poderá ser escalado em um deles. Os valores de pagamento não fazem parte desta demonstração.</Notice><p {...stylex.props(s.helpHint)}>Use “Visualizar como” para alternar os perfis. O militar de demonstração é {me?.graduacao} {me?.nome}. “Restaurar demonstração” remove suas alterações locais e recarrega os exemplos.</p></div></Modal>
    <Modal open={reset} onOpenChange={setReset} title="Restaurar a demonstração?" description="Os cadastros, as inscrições e as seleções voltam aos exemplos iniciais." footer={<><Button variant="secondary" onClick={()=>setReset(false)}>Manter meus dados</Button><Button variant="danger" onClick={()=>{setData(createSeed());setResetVersion(n=>n+1);setReset(false);setRole('militar');navigate('opportunities');notify('Demonstração restaurada. Os exemplos estão prontos para explorar.');}}>Restaurar dados<RotateCcw size={15}/></Button></>}><p>Esta ação não pode ser desfeita. As imagens da biblioteca podem ser reutilizadas em novos cadastros.</p></Modal>
    <div role="status" aria-live="polite" aria-atomic="true" {...stylex.props(s.toastRegion)}>{message && <div {...stylex.props(s.toast)}><span {...stylex.props(s.toastIcon)}><CheckCheck size={19}/></span><p>{message}</p><button aria-label="Dispensar mensagem" onClick={()=>setMessage('')} {...stylex.props(s.toastClose)}><X size={17}/></button></div>}</div>
  </div>;
}

const s=stylex.create({
  app:{minHeight:'100dvh'},
  skipLink:{position:'fixed',left:16,top:{default:-100,':focus':16},zIndex:100,backgroundColor:tokens.blue,color:'white',padding:'12px 18px',borderRadius:6},
  sidebar:{position:'fixed',inset:'0 auto 0 0',width:232,display:{default:'flex','@media (max-width: 900px)':'none'},flexDirection:'column',backgroundColor:'white',borderRightWidth:1,borderRightStyle:'solid',borderRightColor:tokens.border,zIndex:20,padding:'28px 18px 16px'},
  brand:{display:'flex',alignItems:'center',gap:10,paddingInline:7,marginBottom:32},
  crestFrame:{height:44,width:38,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0},
  crest:{width:37,height:42,objectFit:'contain'},
  brandName:{fontSize:19,fontWeight:700,letterSpacing:'-0.055em',whiteSpace:'nowrap'},
  brandAccent:{color:tokens.blue},
  brandCaption:{fontSize:10,letterSpacing:'0.12em',fontWeight:600,color:tokens.muted,marginTop:4},
  unit:{display:'flex',alignItems:'center',gap:10,backgroundColor:'#f7f9fc',borderWidth:1,borderStyle:'solid',borderColor:tokens.border,borderRadius:9,padding:'12px 10px',marginBottom:25},
  unitIcon:{color:tokens.blue,display:'flex',padding:7,borderRadius:7,backgroundColor:'white',borderWidth:1,borderStyle:'solid',borderColor:'#eaf0f9'},
  unitTitle:{display:'block',fontSize:12,fontWeight:600},
  unitSubtitle:{display:'block',fontSize:11,color:tokens.muted,marginTop:2},
  unitDot:{width:5,height:5,borderRadius:'50%',backgroundColor:tokens.green,marginLeft:'auto'},
  nav:{display:'flex',flexDirection:'column'},
  navSectionLabel:{fontSize:10,fontWeight:700,letterSpacing:'0.13em',color:'#5f6e84',margin:'6px 12px 12px'},
  navItem:{display:'flex',alignItems:'center',gap:11,width:'100%',minHeight:47,padding:'12px',marginBottom:5,borderWidth:0,borderStyle:'none',borderRadius:8,backgroundColor:{default:'transparent',':hover':'#f5f8fd'},color:'#61718a',textAlign:'left',fontSize:12,fontWeight:500},
  navActive:{backgroundColor:{default:tokens.blueSoft,':hover':'#e5edfe'},color:tokens.blue,fontWeight:600},
  activeDot:{width:5,height:5,borderRadius:'50%',backgroundColor:tokens.blue,marginLeft:'auto'},
  navCount:{display:'flex',alignItems:'center',justifyContent:'center',minWidth:21,height:20,paddingInline:4,borderRadius:5,fontSize:11,backgroundColor:'#eff3f8',marginLeft:'auto'},
  navRule:{height:1,backgroundColor:'#edf0f5',margin:'19px 10px 20px'},
  sidebarBottom:{marginTop:'auto',paddingTop:28},
  demoCard:{borderWidth:1,borderStyle:'solid',borderColor:'#e9e5d5',backgroundColor:'#fdfcf7',borderRadius:9,padding:13},
  demoEyebrow:{display:'flex',alignItems:'center',gap:5,fontSize:10,fontWeight:700,letterSpacing:'0.055em',color:'#8d793b'},
  yellowDot:{width:4,height:4,borderRadius:'50%',backgroundColor:'#bc9227'},
  demoText:{fontSize:12,lineHeight:1.8,color:'#5f6e84',marginTop:8},
  resetButton:{display:'flex',alignItems:'center',gap:6,backgroundColor:'transparent',borderWidth:0,borderStyle:'none',color:'#736947',fontSize:11,fontWeight:500,padding:'9px 0 0',minHeight:44},
  sidebarFooter:{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:10,color:'#5f6e84',padding:'20px 4px 0'},
  workspace:{marginLeft:{default:232,'@media (max-width: 900px)':0},minWidth:0},
  topbar:{minHeight:80,backgroundColor:'white',borderBottomWidth:1,borderBottomStyle:'solid',borderBottomColor:tokens.border,padding:{default:'12px 34px','@media (max-width: 1100px)':'12px 24px','@media (max-width: 600px)':'10px 16px'},display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap'},
  breadcrumb:{display:'flex',alignItems:'center',gap:10,fontSize:12,color:tokens.muted},
  crumbIcon:{display:{default:'flex','@media (max-width: 900px)':'none'},color:'#7e8b9d'},
  crumbUnit:{display:{default:'block','@media (max-width: 600px)':'none'}},
  crumbChevron:{display:{default:'block','@media (max-width: 600px)':'none'},color:'#98a4b4'},
  crumbCurrent:{fontSize:12,fontWeight:500,color:tokens.text},
  mobileMenu:{display:{default:'none','@media (max-width: 900px)':'flex'},alignItems:'center',justifyContent:'center',width:44,height:44,borderWidth:0,borderStyle:'none',backgroundColor:'transparent',color:tokens.text},
  topbarRight:{display:'flex',alignItems:'center',gap:23,'@media (max-width: 600px)':{justifyContent:'space-between',width:'100%'}},
  roleBox:{display:'flex',alignItems:'center',gap:10},
  roleCaption:{display:{default:'flex','@media (max-width: 1200px)':'none'},alignItems:'center',gap:5,fontSize:9,fontWeight:600,letterSpacing:'0.1em',color:'#5f6e84'},
  roleSwitch:{display:'flex',padding:3,borderWidth:1,borderStyle:'solid',borderColor:'#e6ebf2',backgroundColor:'#f6f8fb',borderRadius:8},
  roleButton:{padding:'8px 14px',minHeight:44,borderRadius:5,borderWidth:0,borderStyle:'none',backgroundColor:'transparent',fontSize:12,fontWeight:500,color:tokens.muted},
  roleActive:{backgroundColor:'white',color:tokens.blue,boxShadow:'0 1px 4px #1a335214'},
  profile:{display:'flex',alignItems:'center',gap:10,borderLeftWidth:1,borderLeftStyle:'solid',borderLeftColor:tokens.border,paddingLeft:20},
  avatar:{display:'grid',placeItems:'center',width:34,height:34,borderRadius:'50%',backgroundColor:'#e9effb',color:'#3c5c93',fontSize:12,fontWeight:600,flexShrink:0},
  profileText:{display:{default:'flex','@media (max-width: 1100px)':'none','@media (max-width: 600px)':'flex','@media (max-width: 380px)':'none'},flexDirection:'column',gap:2,fontSize:11,color:tokens.muted},
  main:{maxWidth:1500,marginInline:'auto',padding:{default:'25px 34px 0','@media (max-width: 1100px)':'24px 24px 0','@media (max-width: 600px)':'18px 16px 0'},outline:'none'},
  mainGreeting:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',fontSize:12,fontWeight:500,marginBottom:21},
  greetingDot:{color:'#b0bac7',paddingInline:6},
  greetingDescription:{fontWeight:400,color:tokens.muted},
  today:{display:'flex',alignItems:'center',gap:6,fontSize:11,color:tokens.muted},
  mainFooter:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:14,flexWrap:'wrap',borderTopWidth:1,borderTopStyle:'solid',borderTopColor:tokens.border,paddingBlock:23,marginTop:30,color:'#5f6e84',fontSize:11},
  footerDot:{color:'#b8c1cd',paddingInline:6},
  helpContent:{display:'flex',flexDirection:'column',gap:24,fontSize:13,color:tokens.muted,lineHeight:1.8},
  helpTitle:{fontSize:16,color:tokens.text,marginBlock:10},
  helpHint:{fontSize:12},
  storageNotice:{marginBottom:16},
  toastRegion:{position:'fixed',bottom:24,right:24,left:{default:'auto','@media (max-width: 600px)':16},maxWidth:470,zIndex:100,pointerEvents:'none'},
  toast:{pointerEvents:'auto',display:'flex',alignItems:'flex-start',gap:12,padding:'16px',backgroundColor:'white',borderWidth:1,borderStyle:'solid',borderColor:'#cfdcef',borderRadius:12,boxShadow:'0 12px 40px #1730522e',fontSize:12,color:tokens.text,lineHeight:1.7},
  toastIcon:{display:'flex',padding:7,backgroundColor:tokens.blueSoft,borderRadius:8,color:tokens.blue,flexShrink:0},
  toastClose:{width:32,height:32,display:'grid',placeItems:'center',borderWidth:0,borderStyle:'none',borderRadius:6,backgroundColor:'transparent',color:tokens.muted,flexShrink:0},
});
