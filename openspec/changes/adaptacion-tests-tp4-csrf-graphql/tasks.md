## 1. Adecuación SDD y aprobación

- [ ] 1.1 Obtener revisión de B y E y aprobación grupal de la adecuación SDD antes de implementar. Confirmar la conservación de los deltas de CA-66 a CA-76 y cookies CA-1 a CA-3, además de CA-4 a CA-9 históricos.
- [ ] 1.2 Confirmar con E las interfaces entregadas, los límites de la acreditación de E y los accesos y puertos requeridos. Registrar los bloqueos específicos de perfil, custodia, inventario, provisión de productos, precarga de dobles y observación del trabajo de servidor.
- [ ] 1.3 Confirmar con B el campo `Query.csrfToken`, sus tipos y loaders y las rutas transitorias aplicables. Registrar el alcance aprobado de la excepción de verde inicial y la secuencia de commits aplicable. Si falta aprobación para un caso, mantener pendiente su aplicación.

## 2. Preparación de tests y consumidores de C

Preparar pruebas con CA-N en el título. Las tareas de esta etapa excluyen la ejecución persistente. Los cambios de auxiliares bajo prueba siguen la secuencia de la sección 5.

- [ ] 2.1 Preparar pruebas de registro para CA-66, CA-67, CA-70 a CA-76 y cookies CA-1 a CA-3 y para CA-69 HTTP si corresponde. Comprobar carga exclusiva, ausencia de hooks históricos y separación de los casos con dobles.
- [ ] 2.2 Separar las rutas reservada e histórica según el diseño, con registro e imports diferidos, sin el grafo de efectos de `tests/helpers.ts` en el recorrido reservado. Mantener los hooks de CA-4 a CA-9 históricos y la cobertura de los demás bloques TP4.
- [ ] 2.3 Preparar CA-66 y CA-67 en HTTP real con sesiones propias, presente, ausente y destruida, y comprobación de cancelación. Preparar CA-68 y CA-69 de dobles con todos los fallos, los cuatro verbos y sus invariantes. Confirmar el consumidor real de CA-69 y su registro con E.
- [ ] 2.4 Preparar CA-70 con observación de envío directo y respuestas reales para login REST, pedidos anónimos y GraphQL JSON de sesión. Usar recursos propios en cada flujo persistente.
- [ ] 2.5 Preparar CA-71 y CA-72 con logout BARISTA y comparación de escritura ADMIN, conservando respuestas exactas, cuerpo y efectos.
- [ ] 2.6 Preparar CA-73 y CA-74 con árbol propio, inventario y comparación de escrituras y bytes. Preparar CA-75 y CA-76 con HTTP real y doble de ejecución aislado y calibrado antes de la carga pertinente.
- [ ] 2.7 Preparar cookies CA-1 a CA-3 con HTTP real, mapa efectivo y cabeceras exactas, y cotejar los contratos históricos CA-4 a CA-9.
- [ ] 2.8 Integrar por selección los consumidores del proveedor, la fixture con UUID, los puertos HTTP y las rutinas de registro, persistencia, conciliación y limpieza por propiedad previstas. Usar accesos aprobados y comprobar fin de solicitudes y de trabajo antes de cualquier baja dependiente.

## 3. Integración del inventario con E

- [ ] 3.1 Extraer del código efectivo el inventario por selección, incluidos archivos, módulos, bloques, capacidades, títulos, padres, subcasos, roles y hooks. Entregarlo a E junto con propósitos, necesidades de preparación y observación de resultados. Conciliar CA-69 aplicable y la separación de las comprobaciones de solo dobles.
- [ ] 3.2 Confirmar con E la integración de ese inventario para la revisión exacta, la prueba de rechazo antes de la carga ante cualquier diferencia y la conservación de las delegaciones históricas sin omisiones ni duplicados. Cotejar los puertos compuestos para cada selección con el diseño.

## 4. Acreditación y autorización

- [ ] 4.1 Confirmar con E el perfil concreto, la identidad y los privilegios comprobables, esquema, destino privado, custodia y registro. Cuando corresponda al perfil local autorizado, exigir las condiciones de constancia y evidencia del host del PR #217, dentro de su alcance.
- [ ] 4.2 Obtener de E la autorización explícita para la selección, la revisión y la ventana coordinada. Confirmar recursos, grafo y guardas. CA-5 por sí solo es insuficiente. Mantener bloqueada cualquier ejecución persistente hasta satisfacer estas precondiciones.

## 5. Ejecución y resultados observados

- [ ] 5.1 Ejecutar por las vías autorizadas los CA de cada selección y las comprobaciones aisladas. Registrar evidencia por CA y variante, estado de Node, revisión, perfil, códigos de salida y estado de cierre. Clasificar rojo contractual, verde inicial o ejecución inválida según la evidencia.
- [ ] 5.2 Formalizar el commit de pruebas correspondiente conforme a los resultados observados y la excepción grupal aplicable. Preservar las aserciones y evitar fallos artificiales y commits vacíos. Si un fallo real exige cambiar producción o el contrato, consultar el alcance con B y el grupo.
- [ ] 5.3 Para CA-66 a CA-70 y los consumidores de CA-71 a CA-76 y cookies CA-1 a CA-3, implementar el lector y el transporte tras la etapa de pruebas que corresponda. Retirar sondeos y usar cabecera exclusiva en escrituras autenticadas, manteniendo flujos directos, negativos deliberados y contratos previos.
- [ ] 5.4 Revalidar el verde selectivo y los consumidores indirectos, el tipado y la limpieza. Guardar el commit funcional separado cuando corresponda y un refactor solo si se requiere.

## 6. Aislamiento, cierre y coordinación

- [ ] 6.1 Verificar aislamiento de los recorridos con dobles y exclusión real de hooks históricos. En los recorridos reservados, verificar propiedad, ausencia de residuos propios, preservación de recursos ajenos y cierre positivo por E. Registrar fallos y retenciones con evidencia saneada.
- [ ] 6.2 Con E y por las entradas integradas y autorizadas, verificar las baterías funcional y de seguridad y el checklist de seguridad. Registrar `npm test`, `npm run test:seguridad` y `npm run check:security` con sus resultados reales y el cierre, y revisar validación, permisos y errores.
- [ ] 6.3 Coordinar con B y D la verificación de CA-30 y CA-31 de la migración. Repetir el inventario de consumidores y entregar evidencia antes del retiro. Confirmar en el cambio de migración su CA-32 y que CA-24 a CA-31 siguen verdes.
- [ ] 6.4 Registrar la evidencia de revisión, selección, perfil, resultados, limpieza y cierre. Validar estrictamente, verificar la consolidación de `imagenes-ruta` y la secuencia de archivo con `sesion`. Marcar tareas solo con evidencia y archivar cuando corresponda.
