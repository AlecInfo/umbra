import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  APP_KEY: Env.schema.string(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string.optional(),

  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string(),
  DB_DATABASE: Env.schema.string(),

  // Optional: with no SMTP_HOST the API sends nothing and hands secrets back
  // to the caller instead. See config/mail.ts.
  SMTP_HOST: Env.schema.string.optional(),
  SMTP_PORT: Env.schema.number.optional(),
  SMTP_SECURE: Env.schema.boolean.optional(),
  SMTP_USER: Env.schema.string.optional(),
  SMTP_PASS: Env.schema.string.optional(),
  MAIL_FROM: Env.schema.string.optional(),
  MAIL_FROM_NAME: Env.schema.string.optional(),

  // Used to build the links inside those emails, and as the allowed CORS origin.
  WEB_PUBLIC_URL: Env.schema.string.optional(),
  // Comma-separated, for a second dashboard hostname or a staging front.
  EXTRA_CORS_ORIGINS: Env.schema.string.optional(),

  // The DB-IP City Lite file nodes are placed with; empty turns the lookup off.
  // Defaults to resources/geoip/dbip-city-lite.mmdb. See app/services/geoip.ts.
  GEOIP_DB_PATH: Env.schema.string.optional(),
  // The GeoNames places a location is searched in; empty turns search off.
  // Defaults to resources/geoip/places.tsv. See app/services/places.ts.
  GEO_PLACES_PATH: Env.schema.string.optional(),

  // Single sign-on through the instance's own identity server. All optional;
  // with no OIDC_ISSUER_URL the login page offers passwords only.
  // See app/services/oidc.ts.
  OIDC_ISSUER_URL: Env.schema.string.optional(),
  OIDC_CLIENT_ID: Env.schema.string.optional(),
  OIDC_CLIENT_SECRET: Env.schema.string.optional(),
  OIDC_DISPLAY_NAME: Env.schema.string.optional(),
  OIDC_ICON: Env.schema.string.optional(),
  OIDC_SCOPES: Env.schema.string.optional(),
  OIDC_REDIRECT_URL: Env.schema.string.optional(),
  OIDC_AUTO_REGISTER: Env.schema.boolean.optional(),
  OIDC_DISABLE_PASSWORD_LOGIN: Env.schema.boolean.optional(),
})
