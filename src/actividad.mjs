import { ABI_SOLICITUD, denegar, enteroDecimal, mismaDireccion, contieneSecretos,
  hashRegistro, claveEvento } from './utilidades.mjs';

const enteroPositivo = n => Number.isSafeInteger(n) && n > 0;

/** Devuelve el precio como BigInt, o null si no es una cadena canónica positiva. */
function precioPositivo(v) {
  try { return enteroDecimal(v) || null; } catch { return null; }
}

/** T4. Valida procedencia, escala, vigencia y desviaciones; las fronteras son inclusivas. */
export function evaluarOraculo(lote, politica, ahora) {
  if (lote?.activo !== politica.activo) return denegar('ACTIVO');
  if (!Array.isArray(lote.fuentes)) return denegar('FUENTE');
  if (!enteroPositivo(ahora)) return denegar('TIEMPO');
  const spot = precioPositivo(lote.spot);
  if (spot === null) return denegar('PRECIO');

  const ids = new Set(), proveedores = new Set(), precios = [];
  for (const f of lote.fuentes) {
    if (typeof f?.id !== 'string' || !Object.hasOwn(politica.fuentes, f.id) || ids.has(f.id)) return denegar('FUENTE');
    if (f.decimales !== politica.decimales) return denegar('DECIMALES');
    if (!enteroPositivo(f.actualizado) || f.actualizado > ahora || ahora - f.actualizado > politica.edadMaxima)
      return denegar('VIGENCIA');
    const precio = precioPositivo(f.precio);
    if (precio === null) return denegar('PRECIO');
    ids.add(f.id);
    // La independencia la decide la política, no un campo declarado por la fuente.
    proveedores.add(politica.fuentes[f.id]);
    precios.push(precio);
  }
  if (proveedores.size < politica.minimoFuentes) return denegar('QUORUM');

  const tolerancia = BigInt(politica.desviacionBps);
  const menor = precios.reduce((a, b) => (b < a ? b : a));
  const mayor = precios.reduce((a, b) => (b > a ? b : a));
  if ((mayor - menor) * 10000n > menor * tolerancia) return denegar('DESACUERDO');
  const referencia = precios.reduce((a, b) => a + b) / BigInt(precios.length);
  const distancia = spot > referencia ? spot - referencia : referencia - spot;
  if (distancia * 10000n > referencia * tolerancia) return denegar('DESVIACION');
  return { permitido: true, codigo: 'OK', precioReferencia: referencia.toString() };
}

/** T5. Decodifica y valida la solicitud antes de cualquier firma. No consume el nonce. */
export function validarSolicitud(solicitud, politica, ahora) {
  if (!solicitud || typeof solicitud !== 'object' || Array.isArray(solicitud)) return denegar('ESTRUCTURA');
  if (contieneSecretos(solicitud)) return denegar('SECRETOS');
  const { origen, chainId, cuenta, destino, datos, valor, vence, nonce, intencion } = solicitud;
  if (origen !== politica.origen) return denegar('ORIGEN');
  if (chainId !== politica.chainId) return denegar('RED');
  if (!mismaDireccion(cuenta, politica.cuenta)) return denegar('CUENTA');
  if (!Number.isSafeInteger(vence) || !(vence > ahora)) return denegar('VENCIDA');
  if (typeof nonce !== 'string' || !nonce || politica.noncesUsados.includes(nonce)) return denegar('NONCE');
  const esBoveda = mismaDireccion(destino, politica.boveda);
  if (!esBoveda && !mismaDireccion(destino, politica.token)) return denegar('DESTINO');

  let wei, accion, args;
  try {
    wei = enteroDecimal(valor);
    const tx = ABI_SOLICITUD.parseTransaction({ data: datos });
    // La recodificación descarta bytes sobrantes que el decodificador tolera.
    if (ABI_SOLICITUD.encodeFunctionData(tx.fragment, tx.args) !== datos.toLowerCase()) return denegar('DATOS');
    accion = tx.name;
    args = tx.args;
  } catch { return denegar('DATOS'); }

  if (esBoveda === (accion === 'approve')) return denegar('ACCION');
  let cantidad = wei, spender = null;
  if (accion === 'depositar') {
    if (wei === 0n || wei > enteroDecimal(politica.maximoDeposito)) return denegar('VALOR');
  } else {
    if (wei !== 0n) return denegar('VALOR');
    if (accion === 'approve') {
      [spender, cantidad] = args;
      if (!mismaDireccion(spender, politica.spender)) return denegar('SPENDER');
      if (cantidad === 0n || cantidad > enteroDecimal(politica.maximoAprobacion)) return denegar('APROBACION');
    }
  }

  const mismoSpender = spender === null ? intencion?.spender == null : mismaDireccion(intencion?.spender, spender);
  if (intencion?.accion !== accion || intencion.cantidad !== cantidad.toString() || !mismoSpender)
    return denegar('INTENCION');
  return { permitido: true, codigo: 'OK', resumen: { red: chainId, cuenta, destino, accion,
    valorWei: valor, cantidad: cantidad.toString(), spender } };
}

function clasificar(e, politica) {
  switch (e.tipo) {
    case 'Pausa':
      return mismaDireccion(e.actor, politica.pausador) ? ['PAUSA', 'MEDIA'] : ['PAUSA_NO_AUTORIZADA', 'CRITICA'];
    case 'Actualizacion': {
      const aprobada = politica.cambios.some(c => mismaDireccion(c.actor, e.actor) &&
        c.txHash.toLowerCase() === e.txHash.toLowerCase() && e.bloque >= c.desde && e.bloque <= c.hasta);
      return aprobada ? null : ['ACTUALIZACION_NO_APROBADA', 'CRITICA'];
    }
    case 'RolConcedido':
      return e.rol === 'ADMIN' && !mismaDireccion(e.actor, politica.administrador) ? ['ESCALAMIENTO', 'CRITICA'] : null;
    case 'Transferencia':
      return enteroDecimal(e.cantidad) > enteroDecimal(politica.umbralTransferencia) ? ['TRANSFERENCIA_ALTA', 'ALTA'] : null;
    default:
      return null;
  }
}

/** T6. Clasifica, deduplica y correlaciona eventos confirmados. Solo recomienda; no ejecuta acciones. */
export function clasificarEventos(eventos, politica) {
  const unicos = new Map();
  for (const e of eventos) {
    if (e.chainId === politica.chainId && mismaDireccion(e.contrato, politica.contrato) && !e.removed &&
      e.bloque <= politica.cabeza && politica.cabeza - e.bloque + 1 >= politica.confirmaciones)
      unicos.set(claveEvento(e), e);
  }
  const alertas = [];
  for (const [clave, e] of [...unicos].sort(([, a], [, b]) => a.bloque - b.bloque || a.logIndex - b.logIndex)) {
    const resultado = clasificar(e, politica);
    if (resultado) alertas.push({ clave, codigo: resultado[0], severidad: resultado[1], bloque: e.bloque,
      contrato: e.contrato, responsable: 'Equipo de respuesta', procedimiento: 'docs/RESPUESTA.md' });
  }
  const incidentes = [];
  for (const cambio of alertas.filter(x => x.codigo === 'ACTUALIZACION_NO_APROBADA')) {
    const escalamiento = alertas.find(x => x.codigo === 'ESCALAMIENTO' &&
      Math.abs(x.bloque - cambio.bloque) <= politica.ventanaBloques);
    if (escalamiento) incidentes.push({ severidad: 'CRITICA', evidencias: [cambio.clave, escalamiento.clave],
      accion: 'Preservar evidencias y solicitar la pausa autorizada al equipo de seguridad' });
  }
  return { procesados: unicos.size, alertas, incidentes };
}

/** T7. Verifica secuencia y checkpoint externo de la bitácora. */
export function verificarBitacora(registros, checkpoint) {
  if (!Array.isArray(registros) || registros.length !== checkpoint?.cantidad) return { valida: false, codigo: 'LONGITUD' };
  let anterior = '0'.repeat(64);
  for (const [i, r] of registros.entries()) {
    if (r?.indice !== i || r.anterior !== anterior || r.hash !== hashRegistro(i, anterior, r.evento))
      return { valida: false, codigo: 'CADENA' };
    anterior = r.hash;
  }
  return anterior === checkpoint.ultimoHash ? { valida: true, codigo: 'OK' } : { valida: false, codigo: 'CHECKPOINT' };
}
