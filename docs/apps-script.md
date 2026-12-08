# Cambios en el Apps Script de Google (guardado seguro)

La app ya funciona con el Apps Script actual. Pero para que el guardado sea **seguro**, hay que hacer este cambio en el script de la planilla:

- **Clave de edición:** sin la clave, nadie puede modificar ni borrar la planilla, aunque conozca la URL.
- **Un guardado a la vez:** si dos personas guardan al mismo tiempo, se procesan de a una y no se mezclan.
- **Respuesta clara:** la app sabe si el guardado salió bien o si hubo un error.

## Pasos

1. Abrí la planilla → **Extensiones → Apps Script**.
2. Buscá la función `doPost` que ya tenés y **cambiale el nombre** a `doPostOriginal`. No toques nada más de esa función.
3. Pegá este código al final del archivo:

```javascript
function doPost(e) {
  var datos;
  try {
    datos = JSON.parse(e.postData.contents);
  } catch (err) {
    return respuestaJson_({ ok: false, error: 'datos inválidos' });
  }

  // 1) Clave de edición
  var clave = PropertiesService.getScriptProperties().getProperty('CLAVE_EDICION');
  if (clave && datos.clave !== clave) {
    return respuestaJson_({ ok: false, error: 'clave' });
  }

  // 2) Nunca aceptar un guardado vacío (evita borrar la base por error)
  if (!datos.rows || !datos.rows.length) {
    return respuestaJson_({ ok: false, error: 'el horario llegó vacío' });
  }

  // 3) Un guardado a la vez
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return respuestaJson_({ ok: false, error: 'otra persona está guardando, probá de nuevo' });
  }
  try {
    doPostOriginal(e);
    return respuestaJson_({ ok: true });
  } catch (err) {
    return respuestaJson_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function respuestaJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
```

4. Definí la clave: **Configuración del proyecto (ícono de engranaje) → Propiedades de la secuencia de comandos → Agregar propiedad**:
   - Propiedad: `CLAVE_EDICION`
   - Valor: la clave que van a usar los preceptores (ej. `eest6-2026`)
5. **Implementar → Administrar implementaciones → ✏️ (editar) → Versión: "Nueva versión" → Implementar.**
   Así la URL **no cambia** y no hace falta tocar la app.

La primera vez que alguien guarde, la app le va a pedir la clave. Después la recuerda en ese navegador.

## Notas

- Si nunca definís `CLAVE_EDICION`, todo sigue funcionando como antes, pero sin protección.
- Mientras el script viejo siga activo, la app confirma el guardado releyendo la planilla. Así que funciona igual, solo que sin clave ni bloqueo.
- **Opcional:** como la URL del script ya estuvo publicada en GitHub, podés crear una **implementación nueva**, con URL nueva, y archivar la vieja. Después cargá la URL nueva en Netlify como variable de entorno `NEXT_PUBLIC_SHEET_API_URL` (**Site configuration → Environment variables**) y volvé a desplegar.
