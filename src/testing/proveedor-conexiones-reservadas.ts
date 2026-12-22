import type { QueryResult, QueryResultRow } from 'pg';
import type { ContextoOperaciones, EvidenciaConexion, PropositoOperacion, PuertosOperaciones } from './operaciones-reserva';
import type { EstadoPrivilegiosTesting } from './aislamiento';

// Puerto interno. El cliente efectivo no se entrega al consumidor de db.ts.
export interface ClienteProveedorReservado {
  identificar(): Promise<EvidenciaConexion | undefined>;
  consultarCatalogo(sql: string, parametros?: readonly unknown[]): Promise<{
    readonly rows: readonly EstadoPrivilegiosTesting[];
  }>;
  query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]): Promise<QueryResult<Fila>>;
  liberar(descartar: boolean): void;
}

export interface InstalacionProveedorReservado {
  readonly contexto: ContextoOperaciones;
  readonly puertos: PuertosOperaciones;
  // El bootstrap fija el propósito de esta entrada. El proveedor no lo deduce del SQL.
  readonly proposito: PropositoOperacion;
  // Confirmación del participante por el canal activo del bootstrap.
  acreditarParticipante(contexto: ContextoOperaciones): Promise<boolean>;
  adquirir(): Promise<ClienteProveedorReservado>;
}

export function instalarProveedorReservado(_instalacion: InstalacionProveedorReservado): void {
  // Esqueleto RED. El proveedor todavía no está conectado al módulo de base de datos.
}
