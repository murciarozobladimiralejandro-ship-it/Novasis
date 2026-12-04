export type User={id:number;username:string;email:string;rol:"admin"|"instructor"};
export type Dashboard={instructores:number;fichas:number;novedades:number;pendientes:number;ausencias:number;llamados:number};
export type Instructor={id:number;nombre:string;documento:string;correo:string;telefono:string;estado:string};
export type Ficha={id:number;numero:string;programa:string;jornada:string;estado:string};
export type Novedad={id:number;empleado:string;tipo:string;fecha:string;descripcion:string;estado:string};
export type Llamado={id:number;ficha_id:number;fecha:string;presentes:number;ausentes:number;observacion:string};
