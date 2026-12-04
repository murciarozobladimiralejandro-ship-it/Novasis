import {useEffect,useState} from "react";
import {api,get,post,put,del} from "./api";
import type {User,Dashboard,Instructor,Ficha,Novedad,Llamado} from "./types";
import {LayoutDashboard, Users, GraduationCap, Bell, ClipboardCheck, LogOut, Plus, Trash2, RefreshCw, Menu, X, Pencil, Save, XCircle, ShieldCheck} from "lucide-react";

function BlackHoleLogin({onLogin}:{onLogin:(u:User,t:string)=>void}){
 const params=new URLSearchParams(window.location.search);
 const resetToken=params.get("reset_token")||"";
 const [mode,setMode]=useState<"login"|"register"|"forgot"|"reset">(resetToken?"reset":"login");
 const [username,setUsername]=useState("");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [loading,setLoading]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [warp,setWarp]=useState(false);
 async function submit(e:any){
  e.preventDefault();setLoading(true);setError("");setMessage("");
  try{
   if(mode==="login"){
    const r=await post<any>("/auth/login",{email,password});
    localStorage.setItem("novasis_token",r.access_token);localStorage.setItem("novasis_user",JSON.stringify(r.user));
    setWarp(true);window.setTimeout(()=>onLogin(r.user,r.access_token),5200);
   }else if(mode==="register"){
    if(password!==confirm)throw new Error("Las contraseñas no coinciden");
    if(password.length<8)throw new Error("La contraseña debe tener al menos 8 caracteres");
    await post<any>("/auth/register",{username,email,password,rol:"instructor"});
    const r=await post<any>("/auth/login",{email,password});
    localStorage.setItem("novasis_token",r.access_token);localStorage.setItem("novasis_user",JSON.stringify(r.user));
    setWarp(true);window.setTimeout(()=>onLogin(r.user,r.access_token),5200);
   }else if(mode==="forgot"){
    const r=await post<any>("/auth/forgot-password",{email});setMessage(r.message);
   }else{
    if(password!==confirm)throw new Error("Las contraseñas no coinciden");
    const r=await post<any>("/auth/reset-password",{token:resetToken,password});setMessage(r.message);
    window.history.replaceState({},"",window.location.pathname);setMode("login");setPassword("");setConfirm("");
   }
  }catch(err:any){setError(err.message)}finally{setLoading(false)}
 }
 const title=mode==="login"?"Bienvenido al universo NOVASIS":mode==="register"?"Crea tu cuenta":mode==="forgot"?"Recuperar contraseña":"Nueva contraseña";
 return <div className={`login ${warp?"warp":""}`}>
  <div className="space-stars stars-one"/><div className="space-stars stars-two"/><div className="nebula nebula-one"/><div className="nebula nebula-two"/>
  <div className="galaxy-orbit orbit-one"/><div className="galaxy-orbit orbit-two"/>
  <div className="neutron"><i/><b/></div>
  <div className="blackhole-scene"><div className="jet jet-top"/><div className="jet jet-bottom"/><div className="accretion accretion-back"/><div className="blackhole-core"/><div className="accretion accretion-front"/><div className="photon-ring"/><div className="hole-glow"/></div>
  <div className="space-dust dust-a"/><div className="space-dust dust-b"/><div className="space-dust dust-c"/>
  <div className="login-card"><div className="brand"><span className="brand-dot">N</span><div><b>NOVASIS</b><small>Gestión inteligente de novedades laborales</small></div></div>
   <div className="eyebrow">✦ SISTEMA DE GESTIÓN ✦</div><h1>{title}</h1>
   <p>{mode==="login"?"Tu espacio de trabajo comienza aquí.":mode==="register"?"Regístrate para comenzar a gestionar tu información.":mode==="forgot"?"Te enviaremos un enlace seguro a tu correo.":"Elige una contraseña segura de mínimo 8 caracteres."}</p>
   <form onSubmit={submit}>
    {mode==="register"&&<label>Nombre completo<input required value={username} onChange={e=>setUsername(e.target.value)} placeholder="Tu nombre" autoComplete="name"/></label>}
    {mode!=="reset"&&<label>Correo electrónico<input required value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="tu@correo.com" autoComplete="email"/></label>}
    {(mode==="login"||mode==="register"||mode==="reset")&&<label>{mode==="reset"?"Nueva contraseña":"Contraseña"}<input required minLength={mode==="login"?1:8} value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="••••••••" autoComplete={mode==="login"?"current-password":"new-password"}/></label>}
    {(mode==="register"||mode==="reset")&&<label>Confirmar contraseña<input required minLength={8} value={confirm} onChange={e=>setConfirm(e.target.value)} type="password" placeholder="Repite tu contraseña" autoComplete="new-password"/></label>}
    {error&&<div className="error">{error}</div>}{message&&<div className="success-message">{message}</div>}
    <button disabled={loading||warp} className="primary">{warp?"Entrando al universo...":loading?"Procesando...":mode==="login"?"Iniciar sesión":mode==="register"?"Crear cuenta":mode==="forgot"?"Enviar enlace de recuperación":"Guardar contraseña"}<span>↗</span></button>
   </form>
   {mode==="login"?<><button className="text-link" type="button" onClick={()=>{setMode("forgot");setError("");setMessage("")}}>¿Olvidaste tu contraseña?</button><div className="switch-mode">¿Aún no tienes cuenta? <button onClick={()=>{setMode("register");setError("");setMessage("")}}>Regístrate</button></div></>:<button className="text-link" type="button" onClick={()=>{setMode("login");setError("");setMessage("")}}>← Volver al inicio de sesión</button>}
   <div className="login-foot">NOVASIS <span>•</span> TU UNIVERSO DE GESTIÓN</div>
  </div>
  {warp&&<div className="warp-caption">Atravesando el horizonte de eventos...</div>}
 </div>
}

const nav=[["dashboard","Dashboard",LayoutDashboard],["instructores","Instructores",Users],["usuarios","Usuarios y permisos",ShieldCheck],["fichas","Fichas",GraduationCap],["novedades","Novedades",Bell],["llamados","Llamados",ClipboardCheck]] as const;

export default function App(){
 const [user,setUser]=useState<User|null>(()=>{try{return JSON.parse(localStorage.getItem("novasis_user")||"null")}catch{return null}});
 if(!user)return <BlackHoleLogin onLogin={(u)=>setUser(u)}/>;
 return <Main user={user} logout={()=>{localStorage.clear();setUser(null)}}/>
}

function Main({user,logout}:{user:User;logout:()=>void}){
 const allowedNav=user.rol==="admin"?nav:nav.filter(([id])=>id==="novedades"||id==="llamados");
 const [page,setPage]=useState(user.rol==="admin"?"dashboard":"novedades"),[open,setOpen]=useState(false);
 return <div className="app"><aside className={open?"side open":"side"}><div className="side-brand"><span className="brand-dot">N</span><b>NOVASIS</b></div><div className="nav">{allowedNav.map(([id,label,Icon])=><button className={page===id?"active":""} onClick={()=>{setPage(id);setOpen(false)}} key={id}><Icon size={19}/>{label}</button>)}</div><div className="side-bottom"><div className="user-mini"><div className="avatar">{user.username.slice(0,1).toUpperCase()}</div><div><b>{user.username}</b><small>{user.rol==="admin"?"Administrador":"Instructor"}</small></div></div><button onClick={logout}><LogOut size={18}/>Cerrar sesión</button></div></aside><main><header><button className="menu" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button><div><b>{allowedNav.find(n=>n[0]===page)?.[1]}</b><small>Panel {user.rol==="admin"?"administrativo":"de instructor"} NOVASIS</small></div><span className="status">● API conectada</span></header><section className="content">{user.rol==="admin"&&page==="dashboard"?<Dashboard/>:user.rol==="admin"&&page==="instructores"?<CrudInstructores user={user}/>:user.rol==="admin"&&page==="usuarios"?<UserManagement/>:user.rol==="admin"&&page==="fichas"?<CrudFichas user={user}/>:page==="novedades"?<CrudNovedades user={user}/>:<CrudLlamados user={user}/>}</section></main></div>
}


type ManagedUser={id:number;username:string;email:string;rol:"admin"|"instructor";estado:string;fichas:number[]};
function UserManagement(){
 const [rows,setRows]=useState<ManagedUser[]>([]);
 const [fichas,setFichas]=useState<Ficha[]>([]);
 const [editing,setEditing]=useState<number|null>(null);
 const [username,setUsername]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [rol,setRol]=useState<"admin"|"instructor">("instructor"),[estado,setEstado]=useState("Activo");
 const [assigned,setAssigned]=useState<number[]>([]);
 const [error,setError]=useState(""),[notice,setNotice]=useState("");
 async function load(){try{const [u,f]=await Promise.all([get<ManagedUser[]>("/usuarios/"),get<Ficha[]>("/fichas/")]);setRows(u);setFichas(f);setError("")}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 function reset(){setEditing(null);setUsername("");setEmail("");setPassword("");setRol("instructor");setEstado("Activo");setAssigned([])}
 function edit(u:ManagedUser){setEditing(u.id);setUsername(u.username);setEmail(u.email);setPassword("");setRol(u.rol);setEstado(u.estado);setAssigned(u.fichas||[]);setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
 async function save(){setError("");setNotice("");try{
  const payload={username,email,password,rol,estado};
  if(editing===null){if(password.length<8)throw new Error("La contraseña debe tener mínimo 8 caracteres");const r=await post<{id:number}>("/usuarios/",payload);if(rol==="instructor")await put(`/usuarios/${r.id}/fichas`,assigned)}
  else {await put(`/usuarios/${editing}`,payload);if(rol==="instructor")await put(`/usuarios/${editing}/fichas`,assigned);else await put(`/usuarios/${editing}/fichas`,[])}
  setNotice(editing===null?"Cuenta creada correctamente.":"Cuenta actualizada correctamente.");reset();await load();
 }catch(e:any){setError(e.message)}}
 async function remove(id:number){if(!window.confirm("¿Eliminar esta cuenta de acceso?"))return;try{await del(`/usuarios/${id}`);await load()}catch(e:any){setError(e.message)}}
 return <div>
  <div className="welcome"><div><h1>Usuarios y permisos</h1><p>Crea cuentas, cambia roles, activa o desactiva accesos y asigna fichas a instructores.</p></div><button onClick={load}><RefreshCw size={17}/> Actualizar</button></div>
  {error&&<div className="error">{error}</div>}{notice&&<div className="success-message">{notice}</div>}
  <div className="panel" style={{marginBottom:18}}>
   <h2>{editing===null?"Crear cuenta de acceso":"Editar cuenta"}</h2>
   <div className="addbar" style={{flexWrap:"wrap"}}>
    <input placeholder="Nombre completo" value={username} onChange={e=>setUsername(e.target.value)}/>
    <input placeholder="Correo" type="email" value={email} onChange={e=>setEmail(e.target.value)}/>
    <input placeholder={editing===null?"Contraseña (mínimo 8 caracteres)":"Nueva contraseña (opcional)"} type="password" value={password} onChange={e=>setPassword(e.target.value)}/>
    <select value={rol} onChange={e=>setRol(e.target.value as any)}><option value="instructor">Instructor</option><option value="admin">Administrador</option></select>
    <select value={estado} onChange={e=>setEstado(e.target.value)}><option>Activo</option><option>Inactivo</option></select>
    <button className="primary" onClick={save}><Save size={16}/>{editing===null?"Crear cuenta":"Guardar cambios"}</button>
    {editing!==null&&<button onClick={reset}><XCircle size={16}/>Cancelar</button>}
   </div>
   {rol==="instructor"&&<div style={{marginTop:14}}>
    <b>Fichas asignadas</b><p style={{color:"#78859a",fontSize:13}}>El instructor solo podrá crear llamados para las fichas seleccionadas.</p>
    <div style={{display:"flex",gap:14,flexWrap:"wrap"}}>{fichas.map(f=><label key={f.id} style={{display:"flex",alignItems:"center",gap:6}}><input type="checkbox" checked={assigned.includes(f.id)} onChange={e=>setAssigned(old=>e.target.checked?[...old,f.id]:old.filter(x=>x!==f.id))}/>{f.numero} · {f.programa}</label>)}</div>
   </div>}
  </div>
  <div className="panel"><div className="table-head"><b>Cuentas registradas</b><span>{rows.length} cuentas</span></div>
   {rows.map(u=><div className="row" key={u.id}><div className="row-icon">{u.rol==="admin"?"A":"I"}</div><div style={{flex:1}}><b>{u.username}</b><small>{u.email} · {u.rol==="admin"?"Administrador":"Instructor"} · {u.estado} · Fichas: {(u.fichas||[]).length}</small></div><button onClick={()=>edit(u)}><Pencil size={16}/></button><button className="danger" onClick={()=>remove(u.id)}><Trash2 size={16}/></button></div>)}
  </div>
 </div>
}

function Dashboard(){
 const [d,setD]=useState<Dashboard|null>(null),[err,setErr]=useState("");
 async function load(){try{setD(await get<Dashboard>("/dashboard"));setErr("")}catch(e:any){setErr(e.message)}}
 useEffect(()=>{load();const x=setInterval(load,3000);return()=>clearInterval(x)},[]);
 if(err)return <div className="panel"><div className="error">{err}</div><button className="primary" onClick={load}>Reintentar</button></div>;
 if(!d)return <div className="loading">Cargando dashboard...</div>;
 return <><div className="welcome"><div><h1>Resumen general</h1><p>Los indicadores se actualizan automáticamente con los datos de la API.</p></div><button onClick={load}><RefreshCw size={17}/> Actualizar</button></div><div className="stats"><Stat title="Instructores" value={d.instructores}/><Stat title="Fichas activas" value={d.fichas}/><Stat title="Novedades" value={d.novedades}/><Stat title="Pendientes" value={d.pendientes}/><Stat title="Ausencias" value={d.ausencias}/><Stat title="Llamados" value={d.llamados}/></div><div className="panel"><h2>Actividad del sistema</h2><p>Dashboard conectado a FastAPI. Cada alta, edición o eliminación modifica estos indicadores.</p><div className="bar"><span style={{width:`${Math.min(100,d.novedades*10+8)}%`}}></span></div></div></>
}
function Stat({title,value}:{title:string,value:number}){return <div className="stat"><small>{title}</small><strong>{value}</strong><span>Datos actuales</span></div>}

function CrudInstructores({user}:{user:User}){
 const empty={nombre:"",documento:"",correo:"",telefono:"",estado:"Activo"};
 const [rows,setRows]=useState<Instructor[]>([]); const [form,setForm]=useState(empty); const [editing,setEditing]=useState<number|null>(null); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
 const load=async()=>{try{setRows(await get<Instructor[]>("/instructores/"));setError("")}catch(e:any){setError(e.message)}};
 useEffect(()=>{load()},[]);
 function change(k:keyof typeof empty,v:string){setForm(old=>({...old,[k]:v}))}
 async function save(){if(!form.nombre.trim()){setError("El nombre es obligatorio.");return}setBusy(true);setError("");try{if(editing!==null)await put(`/instructores/${editing}`,form);else await post("/instructores/",form);setForm(empty);setEditing(null);await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 function edit(x:Instructor){setEditing(x.id);setForm({nombre:x.nombre||"",documento:x.documento||"",correo:x.correo||"",telefono:x.telefono||"",estado:x.estado||"Activo"});window.scrollTo({top:0,behavior:"smooth"})}
 async function remove(id:number){if(!window.confirm("¿Seguro que deseas eliminar este instructor? Esta acción no se puede deshacer."))return;try{await del(`/instructores/${id}`);if(editing===id){setEditing(null);setForm(empty)}await load()}catch(e:any){setError(e.message)}}
 return <div><div className="welcome"><div><h1>Gestión de instructores</h1><p>Crea, consulta, modifica y elimina instructores.</p></div><button onClick={load}><RefreshCw size={17}/> Actualizar</button></div>
 {error&&<div className="error">{error}</div>}
 <div className="panel" style={{marginBottom:18}}><h2>{editing!==null?"Editar instructor":"Registrar instructor"}</h2><div className="addbar" style={{flexWrap:"wrap"}}>
 <input value={form.nombre} onChange={e=>change("nombre",e.target.value)} placeholder="Nombre completo"/>
 <input value={form.documento} onChange={e=>change("documento",e.target.value)} placeholder="Documento"/>
 <input value={form.correo} onChange={e=>change("correo",e.target.value)} type="email" placeholder="Correo electrónico"/>
 <input value={form.telefono} onChange={e=>change("telefono",e.target.value)} placeholder="Teléfono"/>
 <select value={form.estado} onChange={e=>change("estado",e.target.value)} style={{padding:12,border:"1px solid #dce3ed",borderRadius:9}}><option>Activo</option><option>Inactivo</option></select>
 <button className="primary" onClick={save} disabled={busy}>{editing!==null?<><Save size={17}/> Guardar cambios</>:<><Plus size={17}/> Registrar instructor</>}</button>
 {editing!==null&&<button onClick={()=>{setEditing(null);setForm(empty)}}><XCircle size={17}/> Cancelar</button>}
 </div></div>
 <div className="panel"><div className="table-head"><b>Instructores registrados</b><span>{rows.length} registros</span></div>{rows.length===0?<p>No hay instructores registrados.</p>:rows.map(x=><div className="row" key={x.id}><div className="row-icon">{x.nombre.slice(0,1).toUpperCase()}</div><div style={{flex:1}}><b>{x.nombre}</b><small>{x.correo||"Sin correo"} · Documento: {x.documento||"No registrado"} · Teléfono: {x.telefono||"No registrado"} · {x.estado}</small></div><button onClick={()=>edit(x)} title="Editar instructor"><Pencil size={16}/></button><button className="danger" onClick={()=>remove(x.id)} title="Eliminar instructor"><Trash2 size={16}/></button></div>)}</div></div>
}

function CrudFichas({user}:{user:User}){const [rows,setRows]=useState<Ficha[]>([]);const [num,setNum]=useState("");const load=async()=>setRows(await get("/fichas/"));useEffect(()=>{load()},[]);async function add(){if(!num)return;await post("/fichas/",{numero:num,programa:"Análisis y Desarrollo de Software",jornada:"Diurna"});setNum("");load()}async function remove(id:number){if(user.rol==="admin"){await del(`/fichas/${id}`);load()}}return <Crud title="Fichas" canEdit={user.rol==="admin"} input={num} setInput={setNum} add={add} rows={rows.map(x=>({id:x.id,main:x.numero,sub:`${x.programa} · ${x.jornada}`,remove:()=>remove(x.id)}))}/>}
function CrudNovedades({user}:{user:User}){const [rows,setRows]=useState<Novedad[]>([]);const [name,setName]=useState("");const load=async()=>setRows(await get("/novedades/"));useEffect(()=>{load()},[]);async function add(){if(!name)return;await post("/novedades/",{empleado:name,tipo:"Permiso",fecha:new Date().toISOString().slice(0,10),descripcion:"Novedad registrada desde NOVASIS"});setName("");load()}async function remove(id:number){if(user.rol==="admin"){await del(`/novedades/${id}`);load()}}return <Crud title="Novedades laborales" canEdit={user.rol==="admin"} input={name} setInput={setName} add={add} rows={rows.map(x=>({id:x.id,main:`${x.tipo} · ${x.empleado}`,sub:`${x.fecha} · ${x.estado}`,remove:()=>remove(x.id)}))}/>}
function CrudLlamados({user}:{user:User}){
 const [rows,setRows]=useState<Llamado[]>([]); const [fichas,setFichas]=useState<Ficha[]>([]);
 const [ficha,setFicha]=useState(""); const [presentes,setPresentes]=useState("0"); const [ausentes,setAusentes]=useState("0"); const [observacion,setObservacion]=useState(""); const [error,setError]=useState("");
 const load=async()=>{try{setRows(await get("/llamados/"));setError("")}catch(e:any){setError(e.message)}};
 useEffect(()=>{load();get<Ficha[]>("/llamados/fichas").then(x=>{setFichas(x);if(x.length)setFicha(String(x[0].id))}).catch(e=>setError(e.message))},[]);
 async function add(){if(!ficha){setError("No hay fichas activas disponibles.");return}try{await post("/llamados/",{ficha_id:Number(ficha),fecha:new Date().toISOString().slice(0,10),presentes:Number(presentes),ausentes:Number(ausentes),observacion});setObservacion("");setPresentes("0");setAusentes("0");await load()}catch(e:any){setError(e.message)}}
 async function remove(id:number){try{await del(`/llamados/${id}`);load()}catch(e:any){setError(e.message)}}
 return <div><div className="welcome"><div><h1>Llamados a lista</h1><p>Registra la asistencia de tus fichas y consulta tu historial.</p></div></div>
 {error&&<div className="error">{error}</div>}
 <div className="panel" style={{marginBottom:18}}><h2>Crear nuevo llamado</h2><div className="addbar" style={{flexWrap:"wrap"}}>
 <select value={ficha} onChange={e=>setFicha(e.target.value)} style={{padding:12,border:"1px solid #dce3ed",borderRadius:9,minWidth:220}}><option value="">Selecciona una ficha</option>{fichas.map(f=><option key={f.id} value={f.id}>{f.numero} · {f.programa}</option>)}</select>
 <input type="number" min="0" value={presentes} onChange={e=>setPresentes(e.target.value)} placeholder="Presentes" aria-label="Presentes" style={{maxWidth:140}}/><input type="number" min="0" value={ausentes} onChange={e=>setAusentes(e.target.value)} placeholder="Ausentes" aria-label="Ausentes" style={{maxWidth:140}}/><input value={observacion} onChange={e=>setObservacion(e.target.value)} placeholder="Observación (opcional)"/><button className="primary" onClick={add}><Plus size={18}/>Guardar llamado</button></div><small style={{color:"#78859a"}}>El registro queda asociado a tu usuario. El administrador puede consultar todos los llamados.</small></div>
 <div className="panel"><div className="table-head"><b>Mi historial de llamados</b><span>{rows.length} registros</span></div>{rows.length===0?<p>No hay registros todavía. Crea tu primer llamado arriba.</p>:rows.map(x=><div className="row" key={x.id}><div className="row-icon">L</div><div><b>Ficha {x.ficha_id}</b><small>{x.fecha} · Presentes {x.presentes} · Ausentes {x.ausentes}{x.observacion?` · ${x.observacion}`:""}</small></div><button className="danger" onClick={()=>remove(x.id)} title="Eliminar llamado"><Trash2 size={16}/></button></div>)}</div></div>
}
function Crud({title,canEdit,input,setInput,add,rows}:{title:string;canEdit:boolean;input:string;setInput:(s:string)=>void;add:()=>void;rows:{id:number;main:string;sub:string;remove:()=>void}[]}){return <div><div className="welcome"><div><h1>{title}</h1><p>Información almacenada en la base de datos de NOVASIS.</p></div></div>{canEdit&&<div className="addbar"><input value={input} onChange={e=>setInput(e.target.value)} placeholder={`Nuevo registro de ${title.toLowerCase()}`}/><button className="primary" onClick={add}><Plus size={18}/>Registrar</button></div>}<div className="panel"><div className="table-head"><b>Registros</b><span>{rows.length} encontrados</span></div>{rows.length===0?<p>No hay registros.</p>:rows.map(r=><div className="row" key={r.id}><div className="row-icon">{r.main.slice(0,1)}</div><div><b>{r.main}</b><small>{r.sub}</small></div>{canEdit&&<button className="danger" onClick={r.remove}><Trash2 size={16}/></button>}</div>)}</div></div>}
