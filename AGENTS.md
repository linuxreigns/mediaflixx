# MediaFlix - Diagnóstico de Problema de Audio

## Resumen Ejecutivo
**Fecha:** 14 de marzo de 2026  
**Estado:** En progreso (85% completado)  
**Problema Principal:** No se escucha audio en reproducciones dentro de la app MediaFlix
**Última Actualización:** 14 de marzo de 2026, 21:33

## Contexto Técnico
- **Proyecto:** Next.js 16.0.10 con reproductor custom
- **Reproducción local:** Sirve desde `app/api/library/video/[id]/route.ts`
- **Componente principal:** `components/video-player.tsx`
- **Página de reproducción:** `app/watch/[id]/page.tsx`
- **Backend de transcodificación:** `lib/local-library.ts` → `openTranscodeStream`

## Hallazgos Verificados
1. **Backend funcional:** Archivos locales tienen audio real (ej. "House of the Dragon" con audio eac3)
2. **Transcodificación correcta:** API `/api/library/video/...` entrega salida transcodificada con audio AAC válido (160k, stereo, 48kHz)
3. **Volumen real:** Verificado con `ffmpeg volumedetect`
4. **Lógica de transcodificación:** Ya existe para forzar transcodificación cuando audio no es compatible con direct play
5. **Debug overlay funcional:** Implementado y muestra valores reales de `<video>` element

## Problemas Observados
1. **Bloqueo de autenticación:** La app se queda atascada en `/profiles` debido a problemas con Supabase (Anonymous Sign-Ins posiblemente deshabilitado)
2. **Posible conflicto en frontend:** Reproductor custom podría estar interfiriendo con estado del elemento `<video>`
3. **Errores en streams largos:** "Controller is already closed" al servir streams largos
4. **Estado de audio conflictivo:** `video.muted` y `video.defaultMuted` pueden entrar en conflicto con estado de React

## Tareas Completadas ✅

### 1. Instrumentación de Depuración Avanzada
**Archivo:** `components/video-player.tsx`  
**Cambios:** Agregado overlay de debug que muestra en tiempo real:
- `muted`, `defaultMuted`, `volume`, `paused` del elemento `<video>`
- Estado de `readyState` y `networkState`
- Información de pistas de audio detectadas (`audioTracks.length`)
- Estado de `isMuted` y `volume` del componente React
- Modo de reproducción (`transcode` vs `direct`)
- Solo visible en desarrollo (`NODE_ENV === 'development'`)

### 2. Corrección de Conflicto de Estado de Audio
**Problema identificado:** El efecto `[isMuted, playbackRate, volume]` sobrescribía `video.muted` después de que `ensureAudiblePlayback` lo desactivara.  
**Solución:** Eliminada asignación de `video.muted` y `video.defaultMuted` del efecto conflictivo. Ahora:
- `muted` se maneja exclusivamente a través de `handleVolumeChange` y `toggleMute`
- Solo `volume` y `playbackRate` se actualizan desde el estado
- `ensureAudiblePlayback` tiene prioridad para garantizar audio audible al iniciar reproducción
- Corrección de errores TypeScript en la función `updateDebugInfo`

### 3. Verificación de Transcodificación de Audio
**Archivo:** `lib/local-library.ts`  
**Función:** `openTranscodeStream`  
**Verificación:** Produce correctamente audio AAC estéreo con parámetros:
- Codec: `aac`
- Bitrate: `160k`
- Canales: `2` (estéreo)
- Frecuencia: `48000 Hz`
- Mapeo de pistas: Usa `audioMapTarget` correctamente (`0:a:0?` o pista específica)

### 4. Bypass de Desarrollo para Testing
**Archivo:** `app/watch/[id]/page.tsx`  
**Cambios:** Implementado bypass temporal para desarrollo que permite acceso directo a la página de reproducción:
- Agregado parámetro `?dev=true` para saltar verificación de perfil
- Solo funciona cuando `NODE_ENV === 'development'`
- Modificado el efecto `useEffect` para verificar `devMode` antes de redirigir a `/profiles`
- Permite testing directo del audio sin depender de Supabase

### 5. Gestión del Servidor de Desarrollo
**Comandos ejecutados:**
- Matado procesos Next.js en ejecución: `pkill -f "next"`
- Verificado que no haya procesos residuales: `pgrep -f "next" || echo "No processes"`
- Reiniciado servidor: `npm run dev > /tmp/next-dev.log 2>&1 &`
- Servidor disponible en: `http://localhost:3000`

### 6. Diagnóstico de Bloqueo de Perfiles
**Archivo:** `.env.local` - Configuración de Supabase existe:
```
NEXT_PUBLIC_SUPABASE_URL=https://npojrfilmgboxbgyrqrb.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Problema identificado:** Autenticación anónima puede estar deshabilitada o hay problemas de conexión.  
**Archivos afectados:**
- `app/profiles/page.tsx` - Lógica de carga de perfiles con timeouts
- `lib/profile-context.tsx` - Contexto de React para perfiles
- `lib/supabase/config.ts` - Verificación de configuración

## Tareas Pendientes ⏳

### 1. Ejecutar Pruebas con Archivo Local
**Video disponible:** `Undercover.Billionaire.S01E07.Trial.by.Fire.720p.WEBRip.x264-CAFFEiNE.mkv`  
**Ruta:** `/Downloads/Undercover.Billionaire.S01.720p.WEBRip.AAC2.0.x264-CAFFEiNE [NO RAR]/`  
**ID:** `local-c7a9c633fb9615d9dc409641`

**Pruebas a realizar:**
1. Acceder a `http://localhost:3000/watch/local-c7a9c633fb9615d9dc409641?dev=true`
2. Verificar overlay de debug para `muted`, `defaultMuted`, `volume`
3. Probar transcodificación vs. direct play
4. Verificar eventos `volumechange` y `loadedmetadata`
5. Comprobar si el audio es audible al iniciar reproducción

### 2. Implementar Fallback Pragmático
**Si el problema persiste:** Habilitar controles nativos del navegador (`controls` attribute)  
**Enfoque:** Opción temporal en `video-player.tsx` para usar `<video controls>` simplificado

### 3. Correcciones Adicionales de Audio
**Posibles implementaciones:**
1. Forzar `video.muted = false` en `handlePlayPause()` antes de `video.play()`
2. Asegurar que `defaultMuted = false` se establezca antes de cualquier intento de reproducción
3. Agregar `video.load()` después de cambios de muting para asegurar que tomen efecto
4. Implementar logging de eventos de audio para diagnóstico

### 4. Fix de Autenticación Supabase
**Para producción:**
1. Verificar que Anonymous Sign-Ins esté habilitado en Supabase dashboard
2. Verificar conectividad a la URL de Supabase
3. Mejorar manejo de errores en `app/profiles/page.tsx`

## Hipótesis de Causa Raíz
**Más probable:** Conflicto entre `defaultMuted` y estado de React en el reproductor custom

**Evidencia:**
1. `ensureAudiblePlayback` establece `video.defaultMuted = false` y `video.muted = false`
2. El efecto `[isMuted, playbackRate, volume]` establecía `video.muted = isMuted` (sobrescribiendo)
3. Estado `isMuted` inicializado desde `localStorage` podría ser `true`
4. El estado persistente en `localStorage` puede estar en conflicto con la lógica de audio del navegador

**Corrección aplicada:** Separar manejo de `muted` (solo a través de handlers) de `volume`/`playbackRate` (desde estado)

## Riesgos y Consideraciones

### Riesgos Técnicos
1. **Blocker de autenticación:** Impide llegar a la página de reproducción (mitigado con bypass de desarrollo)
2. **Transcodificación pesada:** `ffmpeg` puede consumir recursos en hardware limitado
3. **Compatibilidad de codecs:** Algunos formatos de audio pueden requerir transcodificación forzada
4. **Estado persistente en localStorage:** Puede interferir con la lógica de audio inicial

### Dependencias
1. **Supabase:** Requiere autenticación anónima habilitada y esquema de base de datos
2. **ffmpeg/ffprobe:** Deben estar instalados en el sistema
3. **Next.js 16.0.10:** Modo app con Server Components y Client Components
4. **Node.js:** Versión compatible con Next.js 16

### Próximos Pasos Recomendados
1. **Prioridad alta:** Ejecutar pruebas con archivo local usando overlay de debug
2. **Analizar valores reales:** Verificar `video.muted`, `video.defaultMuted`, `video.volume` en elemento `<video>`
3. **Fallback gradual:** Si no hay audio, habilitar controles nativos → simplificar lógica custom → revisar transcodificación
4. **Testing exhaustivo:** Probar múltiples formatos de audio (AAC, MP3, AC3, EAC3)

## Archivos Modificados
1. `components/video-player.tsx` - Instrumentación de debug + corrección de conflicto de audio + fix TypeScript
2. `app/watch/[id]/page.tsx` - Bypass de desarrollo (`?dev=true` parameter)
3. `AGENTS.md` - Este documento de diagnóstico (actualizado)

## Archivos por Revisar
1. `lib/profile-context.tsx` - Inicialización de `currentProfile`
2. `app/profiles/page.tsx` - Manejo de errores de Supabase
3. `lib/local-library.ts` - Lógica de transcodificación (ya verificada)

## Comandos Útiles
```bash
# Reiniciar servidor
npm run dev

# Matar procesos next
pkill -f "next.*dev"

# Verificar procesos en ejecución
pgrep -f "next" || echo "No processes"

# Verificar API de biblioteca
curl http://localhost:3000/api/library

# Verificar video específico
curl http://localhost:3000/api/library/local-c7a9c633fb9615d9dc409641

# Acceder a página de testing (desarrollo)
http://localhost:3000/watch/local-c7a9c633fb9615d9dc409641?dev=true

# Ver logs del servidor
tail -f /tmp/next-dev.log
```

## Notas de Testing
- **URL de testing:** `http://localhost:3000/watch/local-c7a9c633fb9615d9dc409641?dev=true`
- **Overlay de debug:** Aparece en esquina superior derecha solo en modo desarrollo
- **Información mostrada:** Valores reales de `video.muted`, `video.defaultMuted`, `video.volume`
- **Modo de desarrollo:** Asegurar que `NODE_ENV=development` para ver overlay

## Resultados Esperados
1. Overlay de debug muestra valores correctos de audio
2. Audio audible al iniciar reproducción
3. Controles de volumen funcionan correctamente
4. Estado persistente en localStorage no interfiere con audio inicial

---

*Documento generado automáticamente durante diagnóstico de problema de audio en MediaFlix. Última actualización: 14 de marzo de 2026, 21:33*