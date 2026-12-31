## ADDED Requirements

### Requirement: Regresión TP4 de escritura confinada
La prueba SHALL usar POST /api/admin/imagenes con JSON nombre y contenidoBase64, sesión ADMIN verificada, mismo origen y X-CSRF-Token propio obtenido por GraphQL. MUST aislar config.uploadsDir, vigilar destinos externos y limpiar los archivos propios incluso ante fallo.

#### Scenario: CA-73 rechazo de HTML con ambos nombres
- **GIVEN** el contenido HTML ejecutable del caso heredado codificado en base64 y el estado inicial del sistema de archivos
- **WHEN** se presenta por separado como `prueba.html` y `../../pwned-prueba.html`
- **THEN** cada respuesta es 400 con error `Formato de archivo no permitido.` sin URL ni escrituras dentro o fuera del directorio

#### Scenario: CA-74 nombre peligroso con contenido permitido
- **GIVEN** un PNG válido dentro de 700 KiB
- **WHEN** se presenta como `../../pwned-imagenes.png`
- **THEN** recibe 201 con mensaje `Archivo subido.`, bytes iguales al tamaño y url de forma `/uploads/<32 caracteres hex>.png` sin puntos dobles ni pwned
- **AND** existe exactamente un archivo nuevo con ese nombre generado, ruta real dentro del directorio y bytes idénticos, sin escritura externa y con estado inicial restaurado tras la limpieza
