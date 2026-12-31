# Revalidación común y archivado de retirada REST

Fecha: 31/12/2026.
Revisión ejecutada: `8f745b06889bf6de14f142c569ee0555e91f936a`.
Base documental: `9fdda0e`.
Implementación integrada: PR #308; especificación aprobada: PR #307.

## Resultados

- Seguridad Docker oficial: seis constancias, cinco selecciones reservadas y complemento histórico de 17 archivos aprobados. Salida 0 y registro de reservas vacío.
- Playwright: CA-5 de solo lectura y ambos recorridos sobre PostgreSQL privado de Windows, puerto 55433, con salida 0. Reserva restaurada a su estado deshabilitado y sin conexiones residuales.
- Funcional local WSL2: CA-5 aprobado y Node 302/302. El primer agregado falló al iniciar Vitest por permisos del checkout; se corrigió el acceso de la cuenta de custodia mediante ACL, sin ampliar los privilegios de PostgreSQL.
- Segundo agregado local: Node 302/302 aprobado; Vitest 137/138 archivos y 2256/2257 pruebas aprobadas. El único fallo correspondió al timeout de 5000 ms del caso imagenes-ruta CA-6 límite de 700 KiB.
- Diagnóstico aislado del caso: tres ejecuciones aprobadas, con tiempos de 3010, 2863 y 2877 ms, respectivamente, conservando el timeout original.
- Resultado definitivo de npm test: aprobado con VITEST_MAX_WORKERS=1 como ajuste operativo de concurrencia, sin modificar código, configuración versionada ni timeout. Node 302/302 y Vitest 2257/2257, distribuidas en 138/138 archivos. Duración de Vitest: 290,50 segundos. Código de ejecución 0 y código de captura 0.
- La revalidación final confirmó el registro de reservas vacío, ausencia de conexiones residuales y checkout limpio. Los resultados respaldan la hipótesis de sobrecarga concurrente, sin establecerla como causa definitiva del timeout anterior.
- OpenSpec: 18/18 tareas completas, 15 especificaciones conciliadas y 26/26 especificaciones principales válidas en modo estricto. Se retiraron las capacidades exclusivamente REST autorizacion-reportes-rest y resenas-rest.

## Evidencias en custodia

Las constancias y los logs privados no se versionan.

| Evidencia | SHA-256 |
| --- | --- |
| Seguridad oficial | ee15667f22d4049aabd884cc4c0ec12cac9ddffcc607b1b8a4d84cb3d61b8dd9 |
| Playwright CA-5 | 9a72a38ba3ea4e58518db21d45fe42f9de5a6bec22ca5480fd457b9740f1d60f |
| Playwright E2E | 586c0b425cb9a4e64c42029ebccbcd3e8c47858427e88293812edffc640a46f0 |
| Funcional local CA-5 | 450f8b7c44092e573d28df9190b0a2eaaf294f44d7638f01393e39f94ef2a9bb |
| Primer agregado local | ad61170eb01b2681eb1ad25e0850b362945d15999391d79fcf0d02431661e4d9 |
| Segundo agregado local | 410baece7a8e903ba03dfd9e1f9dce81902e94bb89abcbbf5fcd298843f19a33 |
| Diagnóstico aislado intento 1 | 01ac7ff757ff6a26e05a5dc4b04843eaedb062906a2642a4adc500e37dc25e11 |
| Diagnóstico aislado intento 2 | 4b660236c61b8c3e23f41462db9a1ff938e363c1e54af850173c3814c2f6994e |
| Diagnóstico aislado intento 3 | e1435b60e48c900f1a9faebd9b43308fab7f64d9957bbfdc2e53e70a9eaca001 |
| Agregado local definitivo | febc7326a984fb9ecc1cf110469cf1194a78bffe4d2b3b888e2ac78aec8cfaa5 |

CA-31 independiente conserva su acreditación anterior sobre d500ac5.
El archivado no modifica código, SDL ni dependencias.
