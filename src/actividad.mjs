import { ABI_SOLICITUD, denegar, enteroDecimal, mismaDireccion, contieneSecretos,
  hashRegistro, claveEvento } from './utilidades.mjs';

/** T4. Completar según el contrato de precios del caso. */
export function evaluarOraculo(lote, politica, ahora) { throw new Error('PENDIENTE: T4'); }

/** T5. Decodificar y validar la solicitud antes de cualquier firma. */
export function validarSolicitud(solicitud, politica, ahora) { throw new Error('PENDIENTE: T5'); }

/** T6. Clasificar, deduplicar y correlacionar eventos confirmados. */
export function clasificarEventos(eventos, politica) { throw new Error('PENDIENTE: T6'); }

/** T7. Verificar secuencia y checkpoint externo de la bitácora. */
export function verificarBitacora(registros, checkpoint) { throw new Error('PENDIENTE: T7'); }
