import { MessageKey } from './en'

export const messages: Record<MessageKey, string> = {
  notFound: 'No se encontró: {name}',
  alreadyExists: 'Ya existe: {name}',
  duplicate: 'Este valor ya está en uso: {name}',
  invalid: 'Valor no válido: {name}',
  invalidInput: 'Algunos de los datos enviados no son válidos',
  invalidReference: 'Hace referencia a un registro que no existe, o hay otros registros que dependen de él',
  malformedRequest: 'No se pudo leer la solicitud',
  routeNotFound: 'Esta dirección no existe',
  payloadTooLarge: 'La solicitud es demasiado grande',
  unsupportedMediaType: 'Este tipo de contenido no es compatible',
  tooManyNestedFields: 'Demasiados campos anidados',
  tooManyRequests: 'Demasiados intentos. Inténtalo de nuevo más tarde.',
  internalError: 'Algo salió mal. Inténtalo de nuevo más tarde.',
  loginRequired: 'Inicia sesión',
  wrongCredentials: 'Los datos de acceso son incorrectos',
  invalidToken: 'Tu sesión ya no es válida. Inicia sesión de nuevo.',
  expiredToken: 'Tu sesión ha caducado. Inicia sesión de nuevo.',
  invalidCode: 'Este código es incorrecto o ha caducado',
  forbidden: 'No tienes permiso para hacer esto',
  notVerified: 'Primero verifica tu correo electrónico o tu teléfono'
}

/** Translate your own model names here. They replace {name} above. */
export const names: Record<string, string> = {
  User: 'Usuario',
  Record: 'Registro'
}
