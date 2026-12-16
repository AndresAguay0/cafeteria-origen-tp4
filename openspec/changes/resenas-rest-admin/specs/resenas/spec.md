# Spec Delta

## MODIFIED Requirements

### Requirement: REST de reseñas sin cambios
Leer y publicar por `/api/comentarios` SHALL conservar su comportamiento: autor enviado por el cliente y texto de 3 a 1000 caracteres, medido y guardado sin los espacios de los extremos. El borrado queda fuera de este requirement: exige rol ADMIN (dec. 41, capability `resenas-rest`).

#### Scenario: CA-25 el REST mantiene sus reglas para publicar
- **GIVEN** un visitante sin sesión
- **WHEN** publica por `POST /api/comentarios` un autor propio y un texto de 501 caracteres más espacios en los extremos
- **THEN** la respuesta tiene estado 201, con ese autor y el texto sin los espacios de los extremos
- **AND** si publica un texto de 2 caracteres, la respuesta tiene estado 400
