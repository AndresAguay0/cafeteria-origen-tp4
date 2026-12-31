# Cancelación definitiva de `ampliacion-aislamiento-testing`

El integrante C cancela la implementación de la propuesta aprobada e integrada mediante el PR #144 (commit de especificación `d11f2c1`, integración `2433077`). Se había planteado para adelantar pruebas selectivas de CSRF mientras faltaba la infraestructura de testing. Esa infraestructura corresponde a E y excede las responsabilidades originales de C. Ampliar los auxiliares podría duplicar trabajo e introducir mecanismos temporales innecesarios.

## Estado al retirar la propuesta

En `cd8d19432b4b953376118fa8d910de817c2f156c`, Git registra la integración de los cinco archivos de OpenSpec. Aunque la propuesta todavía indicaba que esperaba aprobación, el PR ya se había integrado. Las 19 casillas de `tasks.md` seguían sin marcar (0/19). No se integraron pruebas ni implementación propias de la ampliación. La cancelación deja ese registro intacto en el historial.

Se retira el directorio activo sin archivar como trabajo implementado y sin sincronizar su delta con `openspec/specs/`. Los cinco requisitos adicionales de `testing-infrastructure` y sus veinte escenarios CA-46 a CA-65 quedan retirados sin consolidar. Se reservan esos números sin reutilizarlos ni renumerar otros criterios.

## Alcance y dependencias

Se mantienen todas las funcionalidades y exigencias de seguridad del TP. La protección previa de `tests/seguridad-limites-consulta.test.ts` sigue vigente. `tests/aislar-pg.cjs` bloquea las llamadas a PostgreSQL para esa suite y `tests/comprobar-aislamiento.cjs` conserva los dobles y los modos `seleccion` y `completo`. Se descartan la extensión a una segunda suite, los controles adicionales de identidad y evidencia y los modos `csrf-rojo` y `csrf-verde`.

Las tareas de C que dependen de E, incluida la preparación y ejecución en rojo de las pruebas dependientes, quedan bloqueadas hasta que E complete, integre y acredite la infraestructura definitiva conforme a la decisión 56, `base-testing` e `infra-testing`. Siguen vigentes la migración del token CSRF, la adaptación de las pruebas TP4 y la verificación de autorización por campo.
