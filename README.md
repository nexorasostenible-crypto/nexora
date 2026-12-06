# NEXORA

Prototipo privado de economía circular para ECONOVA 2026. Proyecto Next.js independiente.

## Abrir en local

Con Node.js 22 o posterior, instala las dependencias con `npm ci` y ejecuta `npm run dev`. Abre http://127.0.0.1:3000. Para validar la compilación ejecuta `npm run build`.

El botón «Probar un ejemplo» completa el reto turístico. También puedes introducir casos de textiles, agua, empaques o equipos. El motor local combina rutas según los recursos detectados; los casos desconocidos reciben una guía inicial. La API `POST /api/motor` permite habilitar IA generativa desde el servidor. Copia `.env.example` a `.env.local` y asigna una clave exclusiva de NEXORA. Solo con esa configuración se envía el desafío al proveedor de IA.

El simulador utiliza supuestos del usuario y muestra sus fórmulas. El alcance social representa el número de participantes previsto. Los aliados son perfiles por verificar. Los avances quedan en el navegador y las recomendaciones se calculan según la meta y el volumen registrado.

## Infraestructura privada

El código está listo para un repositorio privado exclusivo de NEXORA. El esquema inicial de Supabase está en `supabase/migrations` y debe aplicarse en un proyecto dedicado. Sus tablas usan políticas por usuario. La autenticación y sincronización todavía no están conectadas a la interfaz.

Para una vista alojada, vincula únicamente el repositorio privado de NEXORA a un proyecto propio de Vercel y verifica el acceso autenticado a todas sus URL antes de compartirlas. La versión entregada se ejecuta en local y no incluye credenciales ni referencias a proyectos externos.
