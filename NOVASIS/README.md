# NOVASIS – control de roles

## Roles
- **Administrador:** Dashboard, Instructores, Fichas, Novedades y Llamados.
- **Instructor:** solo ve Novedades y Llamados en el menú. No puede consultar Dashboard, Instructores ni Fichas.
- La API también protege `/dashboard`, `/instructores/` (GET incluido) y `/fichas/` (GET incluido): un instructor recibe HTTP 403 aunque intente abrir esos endpoints directamente.
- El registro público crea cuentas con rol `instructor`. No se permite escoger `admin` desde el formulario.

## Inicio rápido en Windows
Desde la carpeta `NOVASIS`, abre PowerShell y ejecuta:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\INICIAR_NOVASIS.ps1
```

El script crea `.venv` si hace falta, instala dependencias del backend y abre dos terminales (backend y frontend). Si Windows no reconoce `npm.cmd`, instala Node.js LTS y vuelve a ejecutar.

## Inicio manual
Terminal 1:

```powershell
cd .\backend
..\.venv\Scripts\python.exe -m pip install -r requirements.txt
..\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2:

```powershell
cd .\frontend
npm.cmd install
npm.cmd run dev
```

Abrir `http://localhost:5173`. Documentación API: `http://127.0.0.1:8000/docs`.

## Cuenta inicial de administrador
- Correo: `admin@novasis.com`
- Contraseña: `123456`

Cámbiala antes de usar datos reales. La base SQLite se crea en `backend/novasis.db`.

## Alcance importante
Las tablas actuales de novedades y llamados no tienen una columna que vincule cada registro con el usuario que lo creó. Por eso este ajuste separa las pantallas administrativas y protege sus endpoints, pero los instructores que acceden a Novedades y Llamados todavía comparten los registros de esas secciones. Para que cada instructor vea exclusivamente sus propios registros, hace falta agregar propietario (`user_id`) a esas tablas y migrar los datos.

## Llamados a lista (actualización)
- El instructor puede crear llamados desde el módulo, elegir una ficha activa, registrar cantidades de presentes/ausentes y agregar observaciones.
- Cada nuevo llamado queda vinculado al usuario autenticado (`user_id`). Los instructores solo consultan, editan o eliminan sus propios llamados; el administrador consulta todos.
- La migración agrega `user_id` automáticamente a bases SQLite existentes. Los llamados históricos sin propietario quedan visibles únicamente al administrador.
- En esta versión el llamado registra totales de asistencia por ficha; todavía no incluye marcación individual por nombre de aprendiz ni asignación formal de fichas a instructores. Las fichas activas se ofrecen a todos los instructores.


## Gestión de cuentas y asignación de fichas
El administrador dispone de **Usuarios y permisos** en el menú lateral. Desde allí puede crear cuentas de administrador o instructor, cambiar nombre/correo/rol, cambiar contraseña, activar/desactivar cuentas y asignar fichas a cada instructor. Los instructores solo ven las fichas que el administrador les asignó y el backend rechaza llamados para fichas no asignadas. El registro público crea únicamente cuentas de instructor; no permite autoasignarse el rol administrador.

La asistencia en esta versión se registra por cantidades de presentes y ausentes, no por marcación individual de cada aprendiz.
