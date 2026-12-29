# Vigía Dengue

Prototipo web para seguir en casa a un paciente con dengue, basado en una cartilla de seguimiento en papel. Diseñado para celular.

**Es un prototipo: no usar con pacientes reales.** No diagnostica ni reemplaza al médico, y varios textos están pendientes de validación médica.

## Qué hace (fase 0)

- Ficha: nombre, edad, teléfono, peso, talla, antecedentes, medicamentos e inicio de síntomas.
- Registro diario del día 1 al 10: fiebre, temperatura, pulso, llenado capilar, presión, orina (volumen, horas y color) y análisis.
- Flujo urinario calculado: mL ÷ (kg × horas). Se muestra sin calificarlo.
- Revisión guiada de los 8 signos de alarma, con "Sí", "No" y "No estoy seguro", y botón directo "Tengo un signo de alarma".
- Gráficos de temperatura, plaquetas y hematocrito.
- Vista para el médico: tabla por días como la cartilla, todo lo anotado y resumen para copiar.
- Datos de ejemplo para probarlo.

Los datos se guardan solo en el navegador (`localStorage`). No hay servidor ni se envía nada.

## Usarlo

No hay nada que compilar ni instalar. Abre `index.html` en el navegador, o sirve la carpeta con cualquier servidor estático:

```bash
python3 -m http.server 8000
```

## Probarlo

```bash
node --test pruebas/*.test.js
```

## Archivos

| Archivo | Contenido |
| --- | --- |
| `logica.js` | Reglas y textos clínicos, sin pantalla |
| `app.js` | Pantallas |
| `estilos.css` | Diseño |
| `pruebas/` | Pruebas de las reglas |

## Pendiente de validación médica

- Aviso para consultar aunque no haya signos de alarma (diabetes, hipertensión, embarazo, menos de 1 año, 65 años o más). Fuentes: NTS 211 del Minsa (2024) y guía de la OPS.
- Flujo urinario de referencia: la cartilla usa 1 a 1,5 mL/kg/h en adultos y la NTS 211 usa 0,5 a 1.
- Signos que la norma suma y la cartilla no trae: acumulación de líquidos, hígado agrandado y hematocrito que sube.
- Qué hacer cuando el paciente responde "No estoy seguro".
- Fase del día 7, que la cartilla no muestra.

## Antes de usarlo con personas

Los datos de salud son datos sensibles según la Ley 29733: hace falta consentimiento por escrito (puede ser electrónico) y una política de privacidad. También conviene consultar a DIGEMID si la app cuenta como dispositivo médico.
