# Informe de auditoría y protección integral

Caso: CacaoAndes · Semana 3

Integrantes:

- Leonardo Andres Carrio Campoverde (leonardo-3003)
- Jose Luis Chanahuano Azogue (JoseLuisCh)
- Denis Fernando Llamuca Melena (Monkyfernando15)

## Decisión propuesta

**Se recomienda continuar el piloto únicamente en el entorno local, con `BovedaSegura`. No se recomienda operar con fondos reales.** `BovedaVulnerable` debe conservarse solo como evidencia. Cualquier operación futura corresponde autorizarla al comité del consorcio, no al auditor.

| Tipo | Contenido |
|---|---|
| Hechos comprobados | Los tres defectos se reproducen en la versión vulnerable. La versión corregida los impide y conserva depósito, pausa, reanudación y retiro legítimos. Pasan 61 de 61 pruebas. |
| Hipótesis | Que los dos proveedores de precio sean realmente independientes y que las cuentas de administración y seguridad estén en manos distintas. El ejercicio lo declara; no lo demuestra. |
| Riesgos pendientes | Poder del administrador sobre los roles, custodia del checkpoint, avisos de seguridad en dependencias y ausencia de revisión independiente. |

Condiciones para pasar de la fase local: revisión independiente del código, administración bajo multifirma con demora, checkpoint custodiado fuera del equipo que escribe la bitácora y actualización evaluada de dependencias.

## Alcance y procedencia

| Elemento | Valor |
|---|---|
| Contratos | `BovedaVulnerable.sol`, `BovedaSegura.sol`, `ReceptoresDePrueba.sol` |
| Políticas | `evaluarOraculo`, `validarSolicitud`, `clasificarEventos`, `verificarBitacora` en `src/actividad.mjs` |
| Versiones | Node.js 24.22.3, solc 0.8.30, Hardhat 3.0.9, ethers 6.15.0, OpenZeppelin Contracts 5.4.0 |
| Red | EVM en memoria, chainId 31337, hardfork Shanghai |
| Ejecución | 21 de diciembre de 2026, Windows 11. El reloj de la EVM está fijado en octubre de 2026 por la configuración |
| Código de partida | Commit `c6394b2`; las correcciones se identifican con los hashes siguientes |

Hashes SHA-256 de los fuentes revisados, calculados sobre los archivos tal como están en GitHub (fin de línea LF):

```text
b3e0e70483ad8bdf042ccb3c30bbff1642bb2a42ff259dfce945c74b861a8199  contracts/BovedaSegura.sol
85dead18670a5929b94a37dd7529ea88e25c8e179feaf2c7cbdc280bd5fbf01c  contracts/BovedaVulnerable.sol
ee1858bb1b42ce9c2d63341c504f8235b33f2074a407def9f77b73ea4775b2b2  contracts/ReceptoresDePrueba.sol
a67bf204d3e676724b47399adefd5a44a10031cd14b463e2a654694fa359306c  src/actividad.mjs
```

En una copia de trabajo de Windows, Git puede convertir los saltos de línea a CRLF y el hash cambia aunque el código sea idéntico. Los tres contratos con CRLF dan `4e5572b0…` (`BovedaSegura.sol`), `bcafe791…` (`BovedaVulnerable.sol`) y `c9c3cd80…` (`ReceptoresDePrueba.sol`). Para comprobarlo en Linux o en Git Bash: `sha256sum contracts/*.sol src/actividad.mjs`.

Direcciones de la sesión registrada en `evidencias/demostracion.json`:

- Bóveda vulnerable: `0x6C946eACF31BfeeD519e86f3D28688C6F1D4BE68`
- Bóveda corregida: `0x1951b064f53DFeFBca83d6ab6D90662A13782abA`

Se manejan dos clases de datos que no deben mezclarse. Los **recibos** proceden de transacciones ejecutadas en la EVM local. Los **precios, solicitudes y eventos del monitor** son entradas preparadas en `datos/escenarios.json`, con direcciones ficticias.

No se evaluó: una red pública, una wallet conectada, un protocolo de crédito, un frontend desplegado, el código interno de las dependencias ni fuzzing o verificación formal.

## Activos, actores y fronteras

Los activos son el ETH virtual de la bóveda, los saldos por titular y el total de obligaciones.

| Actor | Puede | No puede | Control pendiente |
|---|---|---|---|
| Administrador | Conceder y revocar roles | Pausar sin concederse antes el rol; retirar fondos ajenos | Multifirma y demora: hoy una sola clave puede concederse `PAUSADOR` |
| Seguridad (`PAUSADOR`) | Pausar y reanudar | Concederse administración (A15) | Reanudar exige técnicamente una sola cuenta |
| Usuario | Depositar y retirar su saldo | Retirar durante una pausa | Conocer que la pausa también bloquea retiros |
| Receptor externo | Ejecutar código al recibir ETH | Obtener más que su saldo en la versión corregida | Ninguno: se trata como no confiable |

Las fronteras de confianza son cuatro: la llamada externa del retiro, la fuente de precios, la solicitud que llega del frontend y el lugar donde se guarda el checkpoint.

## Hallazgos

### H-01 Reentrada en el retiro

| Campo | Análisis |
|---|---|
| Identificador y título | H-01. El retiro entrega el control antes de consumir el saldo |
| Archivo y función | `contracts/BovedaVulnerable.sol`, `retirarTodo()` |
| Precondiciones | Bóveda sin pausar, fondos de otros titulares y un contrato receptor con saldo propio mayor que cero. No requiere ningún privilegio |
| Reproducción local | Prueba A01. La víctima deposita 3,2 ETH; el receptor aporta 0,8 y vuelve a llamar a `retirarTodo()` desde `receive()` |
| Impacto probado | El receptor obtiene 4 ETH con un aporte de 0,8. La bóveda queda en 0 y la víctima conserva un saldo registrado de 3,2 sin respaldo |
| Severidad y fundamento | **Crítica.** Pérdida total de fondos ajenos, sin privilegios y en una sola transacción |
| Corrección aplicada | T2: se consume el saldo y se reducen las obligaciones antes de la llamada, se comprueba su resultado y se mantiene `nonReentrant` |
| Prueba y evidencia posterior | A06 a A10. En `demostracion.json`, `corregida.recibidoReceptor` es 0,8 ETH y `corregida.bloqueos` es 1 |
| Riesgo residual | Un receptor que siempre rechaza ETH conserva su derecho, pero no puede cobrar: no existe retiro hacia otra dirección |

### H-02 Pausa y reanudación sin autorización

| Campo | Análisis |
|---|---|
| Identificador y título | H-02. Cualquier cuenta puede pausar y reanudar |
| Archivo y función | `contracts/BovedaVulnerable.sol`, `pausar()` y `reanudar()` |
| Precondiciones | Ninguna: basta una cuenta que pague el gas |
| Reproducción local | Prueba A02: una cuenta externa ejecuta `pausar()` y `pausado` pasa a verdadero |
| Impacto probado | Interrupción ordenada por un tercero. Por el código, la pausa bloquea depósitos y retiros, y un tercero también podría levantar una contención legítima |
| Severidad y fundamento | **Alta.** Es trivial y repetible y afecta a todos los usuarios, pero no extrae fondos; por eso no es crítica |
| Corrección aplicada | T3: `_checkRole(PAUSADOR)` antes de cambiar el estado, en pausa y en reanudación |
| Prueba y evidencia posterior | A11 a A15. En `recibos.json`, «Pausa no autorizada rechazada» tiene `status` 0 y 0 eventos |
| Riesgo residual | Compromiso de la cuenta de seguridad o abuso del administrador, que puede conceder el rol |

### H-03 Depósito de importe cero

| Campo | Análisis |
|---|---|
| Identificador y título | H-03. Se aceptan depósitos sin valor |
| Archivo y función | `contracts/BovedaVulnerable.sol`, `depositar()` |
| Precondiciones | Bóveda sin pausar |
| Reproducción local | Prueba A03: un depósito de 0 termina con `status` 1 |
| Impacto probado | La transacción se acepta sin aportar fondos. No altera saldos ni obligaciones |
| Severidad y fundamento | **Baja.** Incumple un requisito y puede aparentar actividad, sin pérdida ni bloqueo |
| Corrección aplicada | T1: reversión con `CantidadCero` antes de escribir el estado |
| Prueba y evidencia posterior | A04 (depósito válido con evento) y A05 (cero rechazado, obligaciones en 0) |
| Riesgo residual | Siguen siendo posibles depósitos mínimos de 1 wei; un mínimo económico sería decisión del negocio |

## Regresión e invariantes

### Secuencia de la reentrada

1. El receptor deposita 0,8: la bóveda tiene 4 ETH y las obligaciones son 4.
2. `retirarTodo()` lee un saldo de 0,8 y envía 0,8 **sin haberlo puesto a cero**.
3. `receive()` vuelve a llamar. El saldo sigue siendo 0,8, por lo que se paga otra vez. Se repite hasta completar cinco pagos: 5 × 0,8 = 4 ETH.
4. Al cerrarse las llamadas, cada nivel resta 0,8 a las obligaciones, que terminan en 0.

El detalle relevante es el paso 4. Al final balance y obligaciones valen 0, de modo que comparar solo esas dos cifras **no revela el robo**. Lo revela la otra invariante: la suma de saldos sigue siendo 3,2 y ya no coincide con las obligaciones. Por eso se comprueban ambas.

| Momento | Balance | Obligaciones | Saldo de la víctima |
|---|---:|---:|---:|
| Vulnerable, antes | 3,2 | 3,2 | 3,2 |
| Vulnerable, después | 0 | 0 | **3,2 sin respaldo** |
| Corregida, tras el callback | 3,2 | 3,2 | 3,2 |
| Corregida, tras el retiro de la víctima | 0 | 0 | 0 |

### Por qué se usan dos defensas

Se retiró cada defensa en una copia temporal del proyecto y se repitió el grupo de auditoría. Es un experimento adicional, no incluido en la suite:

| Variante de `retirarTodo()` | Resultado |
|---|---|
| Orden correcto, sin `nonReentrant` | 16 de 16. El segundo intento encuentra saldo cero |
| Con `nonReentrant`, estado actualizado después de la llamada | Falla A08: durante el callback se observa un saldo de 0,8 ya pagado |
| Sin ninguna de las dos | Fallan A08 y A09: el receptor vuelve a obtener 4 ETH |

La causa raíz es el orden, y es lo que se corrigió. `nonReentrant` por sí solo evita el segundo pago, pero deja visible un estado falso para otro contrato que consulte la bóveda durante el callback. Se mantiene como segunda defensa ante cambios futuros.

### Otros comportamientos comprobados

- **Callback que absorbe el bloqueo (A08):** recupera solo sus 0,8. Durante el callback se observan saldo 0 y obligaciones 3,2.
- **Callback que propaga el fallo (A09):** `TransferenciaFallida` revierte toda la operación, incluido su propio depósito.
- **Receptor que rechaza ETH (A10):** el retiro revierte y su saldo de 0,8 se conserva.
- **Pausa (A11 a A14):** solo seguridad pausa y reanuda; mientras dura, se bloquean depósitos y retiros; después la víctima recupera su depósito.

### Invariantes

1. `totalObligaciones` es igual a la suma de los saldos de los titulares incluidos.
2. El balance es **mayor o igual** que `totalObligaciones`. No se exige igualdad porque un contrato puede recibir ETH forzado sin pasar por `depositar()`.

A16 ejecuta doce depósitos de dos usuarios, de 0,01 a 0,12 ETH, con cuatro retiros intercalados, y comprueba ambas propiedades en cada paso. Termina con activos, total y suma en 0,11 ETH. Es una secuencia fija: detecta regresiones conocidas, pero no explora otros órdenes, importes ni titulares.

## Dependencias y valoración

| Control | Regla | Falla que evita |
|---|---|---|
| Procedencia | Fuente conocida y no repetida | Precio de origen arbitrario |
| Independencia | Al menos dos proveedores según la política | Un proveedor con dos nombres (O07) |
| Escala | Ocho decimales exactos | Error por potencias de diez |
| Vigencia | De 0 a 60 segundos, nunca futura | Precio obsoleto o marca falsa |
| Acuerdo | Diferencia entre fuentes de hasta 10 % | Una fuente comprometida |
| Desviación | Spot a no más de 10 % de la referencia | Spot manipulado |

Las fronteras son inclusivas: con referencia 250 se acepta un spot de 275 y se rechaza 275,00000001 (O09).

**Cálculo ilustrativo**, para cien unidades y factor de 50 %:

- Con la referencia: 100 × 250 × 0,50 = **12.500**
- Con el spot alterado: 100 × 450 × 0,50 = **22.500**

La diferencia es de 10.000, un 80 % más de crédito con la misma garantía. Si el precio real sigue siendo 250, la garantía vale 25.000 y el margen de seguridad cae de 12.500 a 2.500. La política rechaza ese spot con `DESVIACION`, ya que se aleja un 80 % de la referencia.

**Liquidez temporal.** No crea la falla: la amplifica. Un préstamo flash pone a prueba el supuesto de que mover el spot es demasiado caro, porque ofrece mucho capital durante una sola transacción. Si el sistema acepta el spot sin contrastarlo, más capital significa más daño. Si lo contrasta, el capital es irrelevante: O10 obtiene el mismo rechazo con liquidez 1 y con 1.000.000.000.

**En una integración real** estos controles deben ejecutarse dentro del contrato, en la misma transacción y antes de modificar garantías o deudas: al abrir crédito, retirar garantía y liquidar. Validarlos solo en JavaScript permitiría saltárselos llamando directamente al contrato. Además, haría falta evidencia de la independencia de los proveedores: operadores, infraestructura y mercados de origen distintos.

**Límite del diseño.** Con dos fuentes, la media no identifica cuál miente; solo detecta el desacuerdo y detiene la operación. Se prefiere esa indisponibilidad a aceptar un precio falso.

## Solicitudes y permisos

| Caso | Prueba | Decisión |
|---|---|---|
| Depósito de 0,1 ETH a la bóveda prevista | D01 | `OK` |
| Aprobación de 100 unidades al spender previsto | D02 | `OK` |
| `http://localhost.seguro-ejemplo.test` | D03 | `ORIGEN` |
| Red 1 | D04 | `RED` |
| Otra cuenta | D05 | `CUENTA` |
| Otro destino | D06 | `DESTINO` |
| Campo `mnemonic` anidado | D07 | `SECRETOS` |
| Vencimiento igual al instante actual | D08 | `VENCIDA` |
| Aprobación ilimitada con etiqueta limitada | D09 | `APROBACION` |
| Nonce ya utilizado | D11 | `NONCE` |
| Dice depositar, pero el calldata retira | D12 | `INTENCION` |
| Selector desconocido o bytes sobrantes | D13 | `DATOS` |

**Decodificar el calldata** es necesario porque la wallet firma los bytes, no la etiqueta. En D09 la intención visible declara 100 unidades y los bytes autorizan el máximo de uint256: quien confíe en el texto entrega todo el saldo presente y futuro del token. Recodificar y comparar descarta, además, los bytes sobrantes.

**BigInt** evita pérdida de precisión: 0,1 ETH son 10^17 wei, por encima del entero seguro de Number (cerca de 9 × 10^15). D10 distingue `100000000000000001` de `100000000000000000`; con Number serían iguales.

**Cambio de cuenta o red (D14):** invalida el contexto. La interfaz debe descartar la solicitud y construir otra.

**Persistencia necesaria.** La función es pura y no consume nonces: dos llamadas iguales obtienen `OK`. Una aplicación real debe registrar el nonce en el servidor de forma atómica, con unicidad por cuenta y red, y volver a validar justo antes de pedir la firma.

**Lo que no reemplaza.** El vencimiento y el nonce de la solicitud no existen en Solidity, y el máximo de 0,8 ETH es solo de interfaz: quien llame directamente a la bóveda no pasa por esta política. Tampoco sustituye la confirmación en la wallet ni protege frente a un frontend comprometido que elimine la validación.

## Alertas y evidencia

Los seis eventos son sintéticos y no proceden de los recibos de la bóveda.

| Bloque | Evento | Resultado | Motivo |
|---:|---|---|---|
| 100 | Rol OPERADOR concedido por el administrador | Sin alerta | Concesión legítima |
| 101 | Pausa por el pausador conocido | `PAUSA`, media | Autorizada, pero afecta al servicio |
| 102 | Transferencia de 250 | Sin alerta | No supera el umbral de 1000 |
| 103 | Actualización | `ACTUALIZACION_NO_APROBADA`, crítica | No coincide con el cambio aprobado |
| 105 | Rol ADMIN concedido por una cuenta ajena | `ESCALAMIENTO`, crítica | El actor no es el administrador |
| 106 | Transferencia de 1500 | `TRANSFERENCIA_ALTA`, alta | Supera el umbral |

**Incidente.** Las señales de los bloques 103 y 105 están a dos bloques, dentro de la ventana de tres, en la misma red y contrato. En estos datos comparten además el actor `0x000000000000000000000000000000000000006c`, aunque la regla no lo exige. Un cambio no aprobado seguido de una concesión de administración es compatible con una toma de control; es una **hipótesis por investigar**, no una extracción demostrada.

| Control | Aplicación | Prueba |
|---|---|---|
| Identidad del log | `chainId:txHash:logIndex`, con el hash en minúsculas | M02 |
| Confirmaciones | `cabeza - bloque + 1 >= 3`: con cabeza 120 se acepta hasta el bloque 118 | M03 |
| `removed` | Se ignora el log retirado por una reorganización | M04 |
| Ámbito | Misma red y mismo contrato | M05 |
| Cambio aprobado | Actor, hash y ventana 100 a 104 inclusiva, a la vez | M06, M07 |
| Correlación | Distancia máxima de tres bloques | M08 |

**Limitaciones del monitor.** No conserva estado entre ejecuciones, no revierte una alerta si el bloque se reorganiza después y no notifica ni pausa.

**Bitácora:**

| Alteración | Código | Prueba |
|---|---|---|
| Modificar un evento | `CADENA` | B02 |
| Reordenar registros | `CADENA` | B03 |
| Truncar el final | `LONGITUD` | B04 |
| Reescribir y recalcular todos los hashes | `CHECKPOINT` | B05 |

B05 muestra el papel del checkpoint: la cadena reescrita es internamente válida y solo la delata el testigo. Si el checkpoint se guarda junto al log, quien pueda modificar uno puede modificar ambos y la verificación devolvería `OK`. Esta entrega incluye los dos archivos en `evidencias/`, por lo que **no ofrece esa protección**; sirve para reproducir el ejercicio.

Custodia propuesta: enviar cada checkpoint a un almacenamiento de solo adición, administrado por auditoría y no por operación, con firma y fecha. La bitácora no es una blockchain y no acredita quién emitió los eventos.

## Respuesta y gobierno de cambios

Se aplica `docs/RESPUESTA.md` al incidente de los bloques 103 y 105. Los tiempos son objetivos propuestos, no medidos.

| Fase | Responsable | Acción | Criterio de salida | Objetivo |
|---|---|---|---|---|
| Detección | Auditoría | Confirmar red, contrato, identidad del log y tres confirmaciones | Incidente registrado con sus dos claves | 15 min |
| Preservación | Seguridad | Copiar fuentes, estado, saldos, recibos, alertas y checkpoint; calcular hashes | Copias con hash y responsable | 30 min, en paralelo |
| Contención | Seguridad | Pausar y conservar el recibo | `paused()` verdadero; depósitos y retiros rechazados | 30 min |
| Erradicación | Administración | Revocar el rol concedido y rotar credenciales afectadas | Lista de roles revisada | 4 h |
| Remediación | Auditoría | Corregir, repetir la regresión y pedir revisión independiente | 61 pruebas y revisión firmada | Según la causa |
| Recuperación | Comité | Aprobar; seguridad ejecuta la reanudación | Lista de reanudación completa | Tras dos aprobaciones |
| Seguimiento | Operación | Vigilar retiros e invariantes y documentar lecciones | Sin anomalías | 72 h |

Ante exposición activa, la pausa no espera a que termine la preservación, porque el estado anterior sigue disponible en la cadena. La pausa tiene un costo: también impide retirar a los usuarios legítimos. Tampoco devuelve fondos ya transferidos.

**Lista de reanudación:** causa identificada; hallazgos corregidos; 61 pruebas correctas; balance mayor o igual que obligaciones y obligaciones iguales a la suma de saldos; roles revisados; fuentes de precio validadas; evidencias preservadas; dos aprobaciones documentadas.

En la EVM se ensayó la secuencia técnica: rechazo de la pausa externa, pausa por seguridad, reanudación y retiro completo de la víctima (3,2 ETH). La aprobación del comité no se simuló.

**Aviso simulado, no enviado:**

> Detectamos un cambio de configuración no aprobado y una concesión de permisos administrativos en el módulo de garantías. Como precaución, los depósitos y retiros están en pausa. No hemos confirmado pérdida de fondos y la investigación continúa. No es necesario que realice ninguna acción; nunca le pediremos claves ni frases de recuperación. Próxima actualización: en cuatro horas.

**Cambios ordinarios.** Cada cambio tendría un registro con versión, hash del código, pruebas, dos aprobadores distintos del autor, fecha de aprobación y fecha de ejecución al menos 24 horas posterior, con posibilidad de cancelarlo. Es una condición **organizacional**: no hay multifirma ni timelock desplegados, y hoy el contrato no impide saltársela.

## Matriz de evidencia

Todos los archivos están en `evidencias/`.

| Afirmación | Prueba | Archivo y campo | Resultado y límite |
|---|---|---|---|
| La reentrada extrae fondos ajenos | A01 | `demostracion.json`, `vulnerable` | 4 ETH recibidos con 0,8 aportados. Escenario acotado a diez callbacks |
| La corrección la impide | A08, A09 | `demostracion.json`, `corregida` | 0,8 recibidos y 1 bloqueo. Solo los receptores probados |
| Una transferencia fallida conserva el derecho | A10 | `resultados.json`, caso A10 | Saldo de 0,8 conservado |
| La pausa exige autorización | A11, A12 | `recibos.json`, «Pausa no autorizada rechazada» | `status` 0 y 0 eventos. No cubre robo de claves |
| La víctima recupera su depósito | A14 | `demostracion.json`, `corregida.final` | Balance y obligaciones en 0 tras su retiro |
| La contabilidad se mantiene | A16 | `resultados.json`, caso A16 | 0,11 ETH en las tres cifras. Secuencia determinista |
| El spot alterado se rechaza | O08, O10 | `demostracion.json`, `oraculo.manipulado` | `DESVIACION`. Precios preparados |
| El crédito pasaría de 12.500 a 22.500 | O10 | `demostracion.json`, `valoracionIlustrativa` | Cálculo ilustrativo, sin préstamo |
| La aprobación ilimitada se detecta | D09 | `pruebas.txt`, D09 | `APROBACION`. Solicitud ficticia |
| Cuatro alertas y un incidente | M01 | `alertas.json` | Eventos sintéticos |
| La bitácora detecta alteraciones | B01 a B05 | `bitacora.json`, `checkpoint.json` | Depende de un checkpoint confiable |
| Regresión completa | 61 pruebas | `pruebas.txt` | 61 correctas y 0 fallos. No es una auditoría exhaustiva |

Las cuentas, direcciones y hashes de transacción cambian en cada sesión.

## Reflexión y referencias

Que pasen 61 pruebas demuestra que los defectos conocidos están corregidos, no que falten otros. Medidas pendientes, por prioridad:

1. **Administración de roles.** Es el mayor riesgo residual. El constructor separa las cuentas iniciales, pero el administrador puede concederse `PAUSADOR` después. Se propone una multifirma con timelock y alertas por cada cambio de rol.
2. **Custodia del checkpoint.** Sin un testigo independiente, la bitácora no resiste a quien controle el equipo.
3. **Revisión de dependencias.** `npm audit` informó 10 avisos el día de la ejecución (7 altos, 2 moderados y 1 bajo), en paquetes de la cadena de desarrollo como `ws`, `tmp` y `zod`. No se actualizó porque el laboratorio exige versiones fijas. No forman parte del bytecode desplegado, pero deben resolverse antes de reutilizar este entorno o ethers en un servicio.
4. **Monitor persistente.** Guardar el último bloque procesado, tratar reorganizaciones y contrastar más de un RPC.
5. **Publicación del frontend.** Control de despliegues e integridad del código: un frontend alterado anula la validación previa a la firma.

**Decisión abierta para el comité.** La pausa bloquea también los retiros. Protege si la falla está en el retiro, pero concede a seguridad la capacidad de inmovilizar fondos. Convendría definir una duración máxima o una salida de emergencia.

Referencias consultadas, incluidas en el material del laboratorio (`docs/REFERENCIAS.md`):

- Reyes, I. (2026). *Auditoría de Smart Contracts y Seguridad de Plataformas Blockchain*. Material docente de la semana 3.
- Solidity Team. *Security considerations*, versión 0.8.30. https://docs.soliditylang.org/en/v0.8.30/security-considerations.html
- OpenZeppelin. *Contracts 5.x: Utils*. https://docs.openzeppelin.com/contracts/5.x/api/utils
- OpenZeppelin. *Contracts 5.x: Access control*. https://docs.openzeppelin.com/contracts/5.x/access-control
- Chainlink. *Data feeds API reference*. https://docs.chain.link/data-feeds/api-reference
- EIP-1193. *Ethereum Provider JavaScript API*. https://eips.ethereum.org/EIPS/eip-1193
- Nelson, A., Rekhi, S., Souppaya, M., y Scarfone, K. (2025). *NIST SP 800-61 Rev. 3*. https://csrc.nist.gov/pubs/sp/800/61/r3/final
