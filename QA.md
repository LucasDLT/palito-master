# QA final — PalitoMaster

Ejecutar esta checklist **antes** de desplegar `firestore.rules`.

## 1) Envs

### Local (`.env.local`)
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `APP_URL=http://localhost:3000`
- `MERCADOPAGO_ACCESS_TOKEN`
- `MERCADOPAGO_PUBLIC_KEY`
- `MERCADOPAGO_WEBHOOK_SECRET`
- `MERCADOPAGO_CLIENT_SECRET`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`
- `CONTACTO_DEV_EMAIL`
- `NEXT_PUBLIC_CONTACTO_DEV_EMAIL`
- `RESEND_API_KEY`
- `CONTACTO_FROM_EMAIL`
- `CRON_SECRET`

### Sandbox (`.env.test.local`, nunca en Vercel)
- `MERCADOPAGO_ACCESS_TOKEN_TEST`
- `MERCADOPAGO_PUBLIC_KEY_TEST`
- `MERCADOPAGO_WEBHOOK_SECRET_TEST`
- `MERCADOPAGO_PAYER_EMAIL_TEST`
- `MERCADOPAGO_ALLOW_UNSIGNED_WEBHOOK_TEST=true`

### Vercel → Production
- Las mismas variables públicas de Firebase.
- `APP_URL=https://palito-master.vercel.app`
- Mercado Pago production sin sufijo `_TEST`.
- Firebase Admin.
- `CONTACTO_DEV_EMAIL`, `NEXT_PUBLIC_CONTACTO_DEV_EMAIL`, `RESEND_API_KEY`, `CONTACTO_FROM_EMAIL`, `CRON_SECRET`.
- **Ninguna** variable `*_TEST`.

## 2) Claim de superadmin

```bash
npm run superadmin:claim -- email@ejemplo.com on
```

Verificar:
1. Cerrar sesión y volver a ingresar.
2. Entrar a `/superadmin`.
3. Confirmar que no hay botones de editar, eliminar, responder ni resolver.
4. Confirmar que `/api/superadmin/backup` devuelve JSON solo con token de superadmin.

Para quitar:

```bash
npm run superadmin:claim -- email@ejemplo.com off
```

## 3) Webhooks y Mercado Pago

1. Panel de Mercado Pago → Webhooks → URL:
   `https://palito-master.vercel.app/api/mercadopago/webhook`.
2. Eventos: `payment` y `subscription_preapproval`.
3. Secreto del webhook = `MERCADOPAGO_WEBHOOK_SECRET`.
4. En sandbox usar `MERCADOPAGO_WEBHOOK_SECRET_TEST` y `*_ACCESS_TOKEN_TEST` solo en local.
5. Probar los prefijos:
   - `base:{suscripcionId}`: suscripción madre.
   - `extra:{addonId}`: recurrente de sucursal extra.
   - `pago_inicial:{addonId}`: primer cobro proporcional.
   - `cambio:{uid}:{suscripcionId}`: preapproval de cambio de plan.
6. Verificar idempotencia: repetir el mismo webhook no duplica `pagos` ni activa dos veces la sucursal.

## 4) Resend

1. Dominio verificado en Resend.
2. `CONTACTO_FROM_EMAIL` pertenece a ese dominio.
3. `RESEND_API_KEY` con permiso de envío.
4. Enviar un mensaje desde el botón global de contacto: debe llegar a `CONTACTO_DEV_EMAIL` con `reply_to` del usuario.
5. Probar el cron:
   `curl -H "Authorization: Bearer $CRON_SECRET" https://palito-master.vercel.app/api/cron/renovaciones`
6. Confirmar aviso de renovación 48 h antes solo en la cuenta madre, con monto futuro y links de confirmar/cancelar.

## 5) Matriz funcional

| Perfil | Resultado esperado |
|---|---|
| Free | Sin módulos Premium; no puede crear sucursales; PDF usa último período cerrado o estado en vivo. |
| Premium mensual | Plan $4.990; 1 sucursal incluida; al llenarse aparece “Agregar extra”. |
| Premium trimestral | Plan $12.990; 3 sucursales incluidas. |
| Premium anual | Plan $44.990; 5 sucursales incluidas. |
| `premium_gratis` | 5 sucursales, sin cobro, extra se activa sin MP; whitelist intacta. |
| Madre | Crea sucursales y extras; cambia de plan; ve avisos; no ve datos de otras madres. |
| Hija | Chip “Sucursal: nombre”; no crea sucursales; tema heredado en solo lectura; si la madre expira queda en lectura sin borrar datos. |
| Superadmin | `/superadmin` solo lectura; notificaciones agrupadas por sucursal; sin responder/resolver; backup JSON oculto. |
| Cuenta hermana | Solo ve sus propios docs por `ownerId`; no puede leer ni editar la otra cuenta. |

## 6) Navegación y datos

- Botones “Volver” presentes en suscripciones, superadmin y diálogos.
- El JSON de backup **no** tiene botón de descarga visible.
- No se tocó `CORREOS_PREMIUM_GRATIS`.
- No se Migraron ni mezclaron datos de cuentas hermanas.

## 7) Deploy final de reglas

Solo después de pasar la matriz:

```bash
npm run firebase:rules:deploy -- --project <firebase-project-id>
```

Luego repetir el acceso como madre, hija y superadmin para confirmar que las reglas no bloquean lecturas válidas.
