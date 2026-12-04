from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, ConfigDict
import sqlite3, hashlib, hmac, base64, json, time, os, secrets, smtplib, ssl
from email.message import EmailMessage
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

DB = os.getenv("DB_PATH", os.path.join(os.path.dirname(__file__), "novasis.db"))
SECRET = os.getenv("NOVASIS_SECRET", "novasis-local-secret-change-me")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
RESET_TTL_SECONDS = 30 * 60

app = FastAPI(title="NOVASIS API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def token_for(user):
    payload = {"id": user["id"], "exp": int(time.time()) + 86400}
    raw = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    sig = hmac.new(SECRET.encode(), raw.encode(), hashlib.sha256).hexdigest()
    return raw + "." + sig

def current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "No autenticado")
    token = authorization[7:]
    try:
        raw, sig = token.split(".", 1)
        expected = hmac.new(SECRET.encode(), raw.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise ValueError()
        payload = json.loads(base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)))
        if payload["exp"] < time.time():
            raise ValueError()
    except Exception:
        raise HTTPException(401, "Token inválido o vencido")
    con = db()
    user = con.execute("SELECT * FROM usuarios WHERE id=?", (payload["id"],)).fetchone()
    con.close()
    if not user:
        raise HTTPException(401, "Usuario no encontrado")
    return dict(user)

def admin_only(user=Depends(current_user)):
    if user["rol"] != "admin":
        raise HTTPException(403, "Se requiere rol Administrador")
    return user

class RegisterIn(BaseModel):
    username: str
    email: str
    password: str
    rol: str = "instructor"

class LoginIn(BaseModel):
    email: str
    password: str

class ForgotPasswordIn(BaseModel):
    email: EmailStr

class ResetPasswordIn(BaseModel):
    token: str
    password: str

class InstructorIn(BaseModel):
    nombre: str
    documento: str = ""
    correo: str = ""
    telefono: str = ""
    estado: str = "Activo"

class FichaIn(BaseModel):
    numero: str
    programa: str
    jornada: str = "Diurna"
    estado: str = "Activa"

class NovedadIn(BaseModel):
    empleado: str
    tipo: str
    fecha: str
    descripcion: str = ""
    estado: str = "Pendiente"

class LlamadoIn(BaseModel):
    ficha_id: int
    fecha: str
    presentes: int = 0
    ausentes: int = 0
    observacion: str = ""

def init_db():
    con = db()
    con.executescript("""
    CREATE TABLE IF NOT EXISTS usuarios(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      rol TEXT NOT NULL DEFAULT 'instructor',
      estado TEXT NOT NULL DEFAULT 'Activo'
    );
    CREATE TABLE IF NOT EXISTS instructores(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      documento TEXT,
      correo TEXT,
      telefono TEXT,
      estado TEXT DEFAULT 'Activo'
    );
    CREATE TABLE IF NOT EXISTS fichas(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero TEXT NOT NULL,
      programa TEXT NOT NULL,
      jornada TEXT,
      estado TEXT
    );
    CREATE TABLE IF NOT EXISTS novedades(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado TEXT NOT NULL,
      tipo TEXT NOT NULL,
      fecha TEXT NOT NULL,
      descripcion TEXT,
      estado TEXT
    );
    CREATE TABLE IF NOT EXISTS llamados(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ficha_id INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      presentes INTEGER DEFAULT 0,
      ausentes INTEGER DEFAULT 0,
      observacion TEXT,
      user_id INTEGER REFERENCES usuarios(id)
    );
    CREATE TABLE IF NOT EXISTS usuario_fichas(
      user_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      ficha_id INTEGER NOT NULL REFERENCES fichas(id) ON DELETE CASCADE,
      PRIMARY KEY(user_id,ficha_id)
    );
    CREATE TABLE IF NOT EXISTS password_resets(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES usuarios(id)
    );
    """)
    # Migración segura para bases de datos creadas con versiones anteriores.
    cols = [r[1] for r in con.execute("PRAGMA table_info(llamados)").fetchall()]
    if "user_id" not in cols:
        con.execute("ALTER TABLE llamados ADD COLUMN user_id INTEGER REFERENCES usuarios(id)")
    user_cols = [r[1] for r in con.execute("PRAGMA table_info(usuarios)").fetchall()]
    if "estado" not in user_cols:
        con.execute("ALTER TABLE usuarios ADD COLUMN estado TEXT NOT NULL DEFAULT 'Activo'")
    if not con.execute("SELECT 1 FROM usuarios LIMIT 1").fetchone():
        con.execute(
            "INSERT INTO usuarios(username,email,password,rol) VALUES(?,?,?,?)",
            ("Administrador NOVASIS", "admin@novasis.com", hash_password("123456"), "admin")
        )
    if not con.execute("SELECT 1 FROM instructores LIMIT 1").fetchone():
        con.executemany(
            "INSERT INTO instructores(nombre,documento,correo,telefono) VALUES(?,?,?,?)",
            [
                ("Instructor Demo", "100000001", "instructor@novasis.com", "3000000000"),
                ("Carlos Instructor", "100000002", "carlos@novasis.com", "3010000000"),
            ]
        )
    if not con.execute("SELECT 1 FROM fichas LIMIT 1").fetchone():
        con.executemany(
            "INSERT INTO fichas(numero,programa,jornada,estado) VALUES(?,?,?,?)",
            [
                ("3407169", "Análisis y Desarrollo de Software", "Diurna", "Activa"),
                ("3407178", "Análisis y Desarrollo de Software", "Nocturna", "Activa"),
            ]
        )
    if not con.execute("SELECT 1 FROM novedades LIMIT 1").fetchone():
        con.executemany(
            "INSERT INTO novedades(empleado,tipo,fecha,descripcion,estado) VALUES(?,?,?,?,?)",
            [
                ("Instructor Demo", "Permiso", "2026-09-22", "Permiso académico", "Pendiente"),
                ("Carlos Instructor", "Ausencia", "2026-09-21", "Ausencia registrada", "Justificada"),
            ]
        )
    con.commit()
    con.close()

@app.on_event("startup")
def startup():
    init_db()

@app.get("/")
def root():
    return {"app": "NOVASIS", "status": "ok", "docs": "/docs"}

@app.post("/auth/register", status_code=201)
def register(data: RegisterIn):
    rol = "instructor" 
    con = db()
    try:
        cur = con.execute(
            "INSERT INTO usuarios(username,email,password,rol) VALUES(?,?,?,?)",
            (data.username, data.email.lower(), hash_password(data.password), rol)
        )
        con.commit()
        return {"id": cur.lastrowid, "username": data.username, "email": data.email.lower(), "rol": rol}
    except sqlite3.IntegrityError:
        raise HTTPException(409, "El correo ya está registrado")
    finally:
        con.close()

@app.post("/auth/login")
def login(data: LoginIn):
    con = db()
    user = con.execute("SELECT * FROM usuarios WHERE email=? AND password=?", (data.email.lower(), hash_password(data.password))).fetchone()
    con.close()
    if not user:
        raise HTTPException(401, "Correo o contraseña incorrectos")
    u = dict(user)
    if u.get("estado", "Activo") != "Activo":
        raise HTTPException(403, "Esta cuenta está desactivada. Contacta al administrador.")
    return {"access_token": token_for(u), "token_type": "bearer", "user": {"id": u["id"], "username": u["username"], "email": u["email"], "rol": u["rol"]}}

def send_reset_email(to_email: str, reset_url: str):
    gmail_user = os.getenv("GMAIL_USER", "").strip()
    gmail_password = os.getenv("GMAIL_APP_PASSWORD", "").replace(" ", "").strip()
    if not gmail_user or not gmail_password:
        raise HTTPException(503, "Configura GMAIL_USER y GMAIL_APP_PASSWORD en backend/.env")
    msg = EmailMessage()
    msg["Subject"] = "Recuperación de contraseña - NOVASIS"
    msg["From"] = gmail_user
    msg["To"] = to_email
    msg.set_content(
        "Recibimos una solicitud para restablecer tu contraseña de NOVASIS.\\n\\n"
        f"Abre este enlace (válido durante 30 minutos):\\n{reset_url}\\n\\n"
        "Si no solicitaste este cambio, ignora este mensaje."
    )
    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=ssl.create_default_context(), timeout=20) as server:
            server.login(gmail_user, gmail_password)
            server.send_message(msg)
    except Exception:
        raise HTTPException(502, "No se pudo enviar el correo. Revisa Gmail y la contraseña de aplicación.")

@app.post("/auth/forgot-password")
def forgot_password(data: ForgotPasswordIn):
    email = str(data.email).lower().strip()
    con = db()
    user = con.execute("SELECT id FROM usuarios WHERE email=?", (email,)).fetchone()
    if user:
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        now = int(time.time())
        con.execute("UPDATE password_resets SET used=1 WHERE user_id=? AND used=0", (user["id"],))
        con.execute("INSERT INTO password_resets(user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?)",
                    (user["id"], token_hash, now + RESET_TTL_SECONDS, now))
        con.commit()
        con.close()
        send_reset_email(email, f"{FRONTEND_URL.rstrip('/')}/?reset_token={raw_token}")
    else:
        con.close()
    return {"message": "Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña."}

@app.post("/auth/reset-password")
def reset_password(data: ResetPasswordIn):
    if len(data.password) < 8:
        raise HTTPException(400, "La contraseña debe tener al menos 8 caracteres")
    token_hash = hashlib.sha256(data.token.encode()).hexdigest()
    con = db()
    row = con.execute("SELECT id,user_id FROM password_resets WHERE token_hash=? AND used=0 AND expires_at>=?",
                      (token_hash, int(time.time()))).fetchone()
    if not row:
        con.close()
        raise HTTPException(400, "El enlace es inválido, ya fue utilizado o venció")
    con.execute("UPDATE usuarios SET password=? WHERE id=?", (hash_password(data.password), row["user_id"]))
    con.execute("UPDATE password_resets SET used=1 WHERE user_id=?", (row["user_id"],))
    con.commit(); con.close()
    return {"message": "Contraseña actualizada. Ya puedes iniciar sesión."}

@app.get("/auth/me")
def me(user=Depends(current_user)):
    return {"id": user["id"], "username": user["username"], "email": user["email"], "rol": user["rol"]}

def crud_router(table, model, admin=False):
    pass

@app.get("/instructores/")
def instructors(user=Depends(admin_only)):
    con=db(); rows=[dict(x) for x in con.execute("SELECT * FROM instructores ORDER BY id DESC")]; con.close(); return rows

@app.post("/instructores/", status_code=201)
def create_instructor(data: InstructorIn, user=Depends(admin_only)):
    con=db(); cur=con.execute("INSERT INTO instructores(nombre,documento,correo,telefono,estado) VALUES(?,?,?,?,?)", tuple(data.model_dump().values())); con.commit(); row=dict(con.execute("SELECT * FROM instructores WHERE id=?", (cur.lastrowid,)).fetchone()); con.close(); return row

@app.put("/instructores/{id}")
def update_instructor(id:int,data:InstructorIn,user=Depends(admin_only)):
    con=db(); cur=con.execute("UPDATE instructores SET nombre=?,documento=?,correo=?,telefono=?,estado=? WHERE id=?", (*data.model_dump().values(),id)); con.commit(); con.close()
    if cur.rowcount==0: raise HTTPException(404,"Instructor no encontrado")
    return {"message":"Instructor actualizado"}

@app.delete("/instructores/{id}")
def delete_instructor(id:int,user=Depends(admin_only)):
    con=db(); cur=con.execute("DELETE FROM instructores WHERE id=?", (id,)); con.commit(); con.close()
    if cur.rowcount==0: raise HTTPException(404,"Instructor no encontrado")
    return {"message":"Instructor eliminado"}

@app.get("/fichas/")
def fichas(user=Depends(admin_only)):
    con=db(); rows=[dict(x) for x in con.execute("SELECT * FROM fichas ORDER BY id DESC")]; con.close(); return rows

@app.post("/fichas/", status_code=201)
def create_ficha(data:FichaIn,user=Depends(admin_only)):
    con=db(); cur=con.execute("INSERT INTO fichas(numero,programa,jornada,estado) VALUES(?,?,?,?)", tuple(data.model_dump().values())); con.commit(); row=dict(con.execute("SELECT * FROM fichas WHERE id=?", (cur.lastrowid,)).fetchone()); con.close(); return row

@app.put("/fichas/{id}")
def update_ficha(id:int,data:FichaIn,user=Depends(admin_only)):
    con=db(); cur=con.execute("UPDATE fichas SET numero=?,programa=?,jornada=?,estado=? WHERE id=?", (*data.model_dump().values(),id)); con.commit(); con.close()
    if cur.rowcount==0: raise HTTPException(404,"Ficha no encontrada")
    return {"message":"Ficha actualizada"}

@app.delete("/fichas/{id}")
def delete_ficha(id:int,user=Depends(admin_only)):
    con=db(); cur=con.execute("DELETE FROM fichas WHERE id=?", (id,)); con.commit(); con.close()
    if cur.rowcount==0: raise HTTPException(404,"Ficha no encontrada")
    return {"message":"Ficha eliminada"}

@app.get("/novedades/")
def novedades(user=Depends(current_user)):
    con=db(); rows=[dict(x) for x in con.execute("SELECT * FROM novedades ORDER BY id DESC")]; con.close(); return rows

@app.post("/novedades/",status_code=201)
def create_novedad(data:NovedadIn,user=Depends(current_user)):
    con=db(); cur=con.execute("INSERT INTO novedades(empleado,tipo,fecha,descripcion,estado) VALUES(?,?,?,?,?)", tuple(data.model_dump().values())); con.commit(); row=dict(con.execute("SELECT * FROM novedades WHERE id=?", (cur.lastrowid,)).fetchone()); con.close(); return row

@app.put("/novedades/{id}")
def update_novedad(id:int,data:NovedadIn,user=Depends(current_user)):
    con=db(); cur=con.execute("UPDATE novedades SET empleado=?,tipo=?,fecha=?,descripcion=?,estado=? WHERE id=?", (*data.model_dump().values(),id)); con.commit(); con.close()
    if cur.rowcount==0: raise HTTPException(404,"Novedad no encontrada")
    return {"message":"Novedad actualizada"}

@app.delete("/novedades/{id}")
def delete_novedad(id:int,user=Depends(admin_only)):
    con=db(); cur=con.execute("DELETE FROM novedades WHERE id=?", (id,)); con.commit(); con.close()
    if cur.rowcount==0: raise HTTPException(404,"Novedad no encontrada")
    return {"message":"Novedad eliminada"}

@app.get("/llamados/fichas")
def fichas_para_llamado(user=Depends(current_user)):
    con = db()
    if user["rol"] == "admin":
        rows = [dict(x) for x in con.execute("SELECT * FROM fichas WHERE lower(estado) IN ('activa','activo') ORDER BY numero")]
    else:
        rows = [dict(x) for x in con.execute("""SELECT f.* FROM fichas f JOIN usuario_fichas uf ON uf.ficha_id=f.id
          WHERE uf.user_id=? AND lower(f.estado) IN ('activa','activo') ORDER BY f.numero""", (user["id"],))]
    con.close()
    return rows

@app.get("/llamados/")
def llamados(user=Depends(current_user)):
    con = db()
    if user["rol"] == "admin":
        rows = [dict(x) for x in con.execute("SELECT * FROM llamados ORDER BY id DESC")]
    else:
        rows = [dict(x) for x in con.execute("SELECT * FROM llamados WHERE user_id=? ORDER BY id DESC", (user["id"],))]
    con.close()
    return rows

@app.get("/llamados/ficha/{ficha_id}")
def llamados_ficha(ficha_id:int,user=Depends(current_user)):
    con=db()
    if user["rol"] == "admin":
        rows=[dict(x) for x in con.execute("SELECT * FROM llamados WHERE ficha_id=? ORDER BY id DESC",(ficha_id,))]
    else:
        rows=[dict(x) for x in con.execute("SELECT * FROM llamados WHERE ficha_id=? AND user_id=? ORDER BY id DESC",(ficha_id,user["id"]))]
    con.close(); return rows

@app.post("/llamados/",status_code=201)
def create_llamado(data:LlamadoIn,user=Depends(current_user)):
    con=db()
    if not con.execute("SELECT 1 FROM fichas WHERE id=?", (data.ficha_id,)).fetchone():
        con.close(); raise HTTPException(404,"Ficha no encontrada")
    if user["rol"] != "admin" and not con.execute("SELECT 1 FROM usuario_fichas WHERE user_id=? AND ficha_id=?", (user["id"], data.ficha_id)).fetchone():
        con.close(); raise HTTPException(403,"No tienes asignada esta ficha. Contacta al administrador.")
    cur=con.execute("INSERT INTO llamados(ficha_id,fecha,presentes,ausentes,observacion,user_id) VALUES(?,?,?,?,?,?)",
                    (*data.model_dump().values(), user["id"]))
    con.commit(); row=dict(con.execute("SELECT * FROM llamados WHERE id=?", (cur.lastrowid,)).fetchone()); con.close(); return row

@app.put("/llamados/{id}")
def update_llamado(id:int,data:LlamadoIn,user=Depends(current_user)):
    con=db()
    row=con.execute("SELECT * FROM llamados WHERE id=?", (id,)).fetchone()
    if not row: con.close(); raise HTTPException(404,"Llamado no encontrado")
    if user["rol"] != "admin" and row["user_id"] != user["id"]:
        con.close(); raise HTTPException(403,"No puedes modificar llamados de otro instructor")
    con.execute("UPDATE llamados SET ficha_id=?,fecha=?,presentes=?,ausentes=?,observacion=? WHERE id=?", (*data.model_dump().values(),id))
    con.commit(); con.close(); return {"message":"Llamado actualizado"}

@app.delete("/llamados/{id}")
def delete_llamado(id:int,user=Depends(current_user)):
    con=db(); row=con.execute("SELECT * FROM llamados WHERE id=?", (id,)).fetchone()
    if not row: con.close(); raise HTTPException(404,"Llamado no encontrado")
    if user["rol"] != "admin" and row["user_id"] != user["id"]:
        con.close(); raise HTTPException(403,"No puedes eliminar llamados de otro instructor")
    con.execute("DELETE FROM llamados WHERE id=?", (id,)); con.commit(); con.close()
    return {"message":"Llamado eliminado"}


class UserAdminIn(BaseModel):
    username: str
    email: EmailStr
    password: str = ""
    rol: str = "instructor"
    estado: str = "Activo"

@app.get("/usuarios/")
def list_users(user=Depends(admin_only)):
    con=db()
    rows=[dict(x) for x in con.execute("SELECT id,username,email,rol,estado FROM usuarios ORDER BY id DESC")]
    for row in rows:
        row["fichas"]=[r["ficha_id"] for r in con.execute("SELECT ficha_id FROM usuario_fichas WHERE user_id=? ORDER BY ficha_id",(row["id"],))]
    con.close()
    return rows

@app.post("/usuarios/",status_code=201)
def create_user(data:UserAdminIn,user=Depends(admin_only)):
    if len(data.password)<8: raise HTTPException(400,"La contraseña debe tener al menos 8 caracteres")
    if data.rol not in ("admin","instructor"): raise HTTPException(400,"Rol inválido")
    con=db()
    try:
        cur=con.execute("INSERT INTO usuarios(username,email,password,rol,estado) VALUES(?,?,?,?,?)",
          (data.username.strip(),str(data.email).lower(),hash_password(data.password),data.rol,data.estado))
        con.commit()
        return {"id":cur.lastrowid,"message":"Usuario creado"}
    except sqlite3.IntegrityError: raise HTTPException(409,"Ese correo ya está registrado")
    finally: con.close()

@app.put("/usuarios/{user_id}")
def update_user(user_id:int,data:UserAdminIn,user=Depends(admin_only)):
    if data.rol not in ("admin","instructor"): raise HTTPException(400,"Rol inválido")
    con=db()
    row=con.execute("SELECT id FROM usuarios WHERE id=?",(user_id,)).fetchone()
    if not row: con.close(); raise HTTPException(404,"Usuario no encontrado")
    if user_id==user["id"] and data.estado!="Activo": con.close(); raise HTTPException(400,"No puedes desactivar tu propia cuenta")
    try:
        con.execute("UPDATE usuarios SET username=?,email=?,rol=?,estado=? WHERE id=?",
          (data.username.strip(),str(data.email).lower(),data.rol,data.estado,user_id))
        if data.password.strip():
            if len(data.password)<8: raise HTTPException(400,"La contraseña debe tener al menos 8 caracteres")
            con.execute("UPDATE usuarios SET password=? WHERE id=?",(hash_password(data.password),user_id))
        con.commit()
        return {"message":"Usuario actualizado"}
    except sqlite3.IntegrityError: raise HTTPException(409,"Ese correo ya está registrado")
    finally: con.close()

@app.delete("/usuarios/{user_id}")
def delete_user(user_id:int,user=Depends(admin_only)):
    if user_id==user["id"]: raise HTTPException(400,"No puedes eliminar tu propia cuenta")
    con=db()
    con.execute("DELETE FROM usuario_fichas WHERE user_id=?",(user_id,))
    cur=con.execute("DELETE FROM usuarios WHERE id=?",(user_id,))
    con.commit(); con.close()
    if not cur.rowcount: raise HTTPException(404,"Usuario no encontrado")
    return {"message":"Usuario eliminado"}

@app.put("/usuarios/{user_id}/fichas")
def set_user_fichas(user_id:int, ficha_ids:list[int], user=Depends(admin_only)):
    con=db()
    if not con.execute("SELECT 1 FROM usuarios WHERE id=? AND rol='instructor'",(user_id,)).fetchone():
        con.close(); raise HTTPException(404,"Instructor no encontrado")
    for ficha_id in ficha_ids:
        if not con.execute("SELECT 1 FROM fichas WHERE id=?",(ficha_id,)).fetchone():
            con.close(); raise HTTPException(404,f"Ficha {ficha_id} no encontrada")
    con.execute("DELETE FROM usuario_fichas WHERE user_id=?",(user_id,))
    con.executemany("INSERT INTO usuario_fichas(user_id,ficha_id) VALUES(?,?)",[(user_id,f) for f in set(ficha_ids)])
    con.commit(); con.close()
    return {"message":"Fichas asignadas correctamente"}

@app.get("/dashboard")
def dashboard(user=Depends(admin_only)):
    con=db()
    data = {
        "instructores": con.execute("SELECT COUNT(*) c FROM instructores").fetchone()["c"],
        "fichas": con.execute("SELECT COUNT(*) c FROM fichas").fetchone()["c"],
        "novedades": con.execute("SELECT COUNT(*) c FROM novedades").fetchone()["c"],
        "pendientes": con.execute("SELECT COUNT(*) c FROM novedades WHERE estado='Pendiente'").fetchone()["c"],
        "ausencias": con.execute("SELECT COUNT(*) c FROM novedades WHERE lower(tipo)='ausencia'").fetchone()["c"],
        "llamados": con.execute("SELECT COUNT(*) c FROM llamados").fetchone()["c"],
    }
    con.close()
    return data
