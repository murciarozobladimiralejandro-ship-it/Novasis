const BASE = ((import.meta as any).env?.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export async function api<T>(path:string, options:RequestInit={}) {
  const token = localStorage.getItem("novasis_token");
  const headers:any = {"Content-Type":"application/json", ...(options.headers||{})};
  if(token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(BASE+path,{...options,headers});
  const data = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.detail || "Error en la API");
  return data as T;
}
export const get = <T,>(p:string)=>api<T>(p);
export const post = <T,>(p:string,b:any)=>api<T>(p,{method:"POST",body:JSON.stringify(b)});
export const put = <T,>(p:string,b:any)=>api<T>(p,{method:"PUT",body:JSON.stringify(b)});
export const del = <T,>(p:string)=>api<T>(p,{method:"DELETE"});
