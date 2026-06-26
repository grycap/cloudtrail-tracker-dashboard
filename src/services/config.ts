const requiredEnv = (key: keyof ImportMetaEnv): string => {
  const value = import.meta.env[key]

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${key}`)
  }

  return value
}

export const API_CONFIG = {
  GENERAL: requiredEnv('VITE_API_URL_GENERAL'),
  OTEADOR: requiredEnv('VITE_API_URL_OTEADOR'),
}
