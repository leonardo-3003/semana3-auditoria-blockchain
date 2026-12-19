# Informe de auditoría y protección integral

Autor estudiante: [completar] · Caso: CacaoAndes · Semana 3

Complete y exporte este informe a PDF. Sustente las afirmaciones con archivos de evidencia y casos de prueba. La salida automática es un insumo de evaluación; no sustituye el razonamiento.

## Decisión propuesta

Indique si recomienda continuar el piloto local, qué condiciones exige y quién autorizaría una futura operación. Distinga hechos comprobados, hipótesis y riesgos pendientes.

## Alcance y procedencia

Identifique contratos, funciones, compilador, dependencias, configuración, fecha de ejecución y archivos revisados. Delimite EVM local, valoración preparada, solicitudes ficticias y eventos sintéticos. Explique qué no fue evaluado. Si usa git, anote el commit; en otro caso, conserve hashes de los fuentes revisados.

## Activos actores y fronteras

Describa fondos virtuales, saldos, obligaciones, cuentas de administración y seguridad, usuarios, receptores y dependencias. Indique capacidades de cada rol y controles de custodia pendientes.

## Hallazgos

Repita esta estructura para las tres debilidades iniciales:

| Campo | Análisis |
|---|---|
| Identificador y título | [completar] |
| Archivo y función | [completar] |
| Precondiciones | [completar] |
| Reproducción local | [completar] |
| Impacto probado | [completar] |
| Severidad y fundamento | [completar] |
| Corrección aplicada | [completar] |
| Prueba y evidencia posterior | [completar] |
| Riesgo residual | [completar] |

## Regresión e invariantes

Explique la secuencia de reentrada, el estado observado durante callbacks, el receptor que rechaza ETH y los casos de pausa. Compare activos, suma de saldos y obligaciones antes y después. Analice el recorrido determinista de doce depósitos y sus retiros intercalados, sin atribuirle cobertura exhaustiva.

## Dependencias y valoración

Justifique fuente, independencia declarada, decimales, antigüedad y desviación. Desarrolle el cálculo ilustrativo con cien unidades y factor 50 %. Explique por qué la liquidez temporal amplifica una falla y qué controles deben ejecutarse antes de modificar garantías o deudas en una implementación integrada.

## Solicitudes y permisos

Presente una decisión permitida y rechazos por origen, red, cuenta, destino, aprobación ilimitada, intención, nonce y vencimiento. Indique qué aporta decodificar calldata y usar BigInt. Explique la persistencia necesaria y los controles de wallet y contrato que esta política no reemplaza.

## Alertas y evidencia

Relacione las cuatro alertas con los seis eventos y explique el incidente correlacionado. Documente identidad del log, confirmaciones, removed, ventana y ámbito. Compruebe modificación, reordenación, truncamiento y reescritura de hashes. Proponga custodia independiente del checkpoint.

## Respuesta y gobierno de cambios

Complete `docs/RESPUESTA.md` para el caso. Asigne responsables y criterios de contención, recuperación y seguimiento. Indique cómo documentaría dos aprobaciones y 24 horas de demora ordinaria, distinguiéndolo de un mecanismo contractual desplegado.

## Matriz de evidencia

| Afirmación | Prueba | Archivo y campo | Resultado y límite |
|---|---|---|---|
| [completar] | [identificador] | [ruta/campo] | [completar] |

Adjunte los seis JSON y `pruebas.txt`. No presente eventos sintéticos como logs obtenidos de los recibos de la bóveda. Los hashes cambian entre sesiones.

## Reflexión y referencias

Priorice al menos tres medidas pendientes para operar fuera del laboratorio: responsabilidades, administración de roles, revisión de dependencias, publicación de frontend, RPC, persistencia, reorganizaciones o custodia de evidencias. Sustente sus decisiones con las referencias consultadas.
