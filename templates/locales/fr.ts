import { MessageKey } from './en'

export const messages: Record<MessageKey, string> = {
  notFound: 'Introuvable : {name}',
  alreadyExists: 'Existe déjà : {name}',
  duplicate: 'Cette valeur est déjà utilisée : {name}',
  invalid: 'Valeur non valide : {name}',
  invalidInput: 'Certaines informations envoyées ne sont pas valides',
  invalidReference: 'Référence à un enregistrement qui n’existe pas, ou dont d’autres dépendent encore',
  malformedRequest: 'La requête n’a pas pu être lue',
  routeNotFound: 'Cette adresse n’existe pas',
  payloadTooLarge: 'La requête est trop volumineuse',
  unsupportedMediaType: 'Ce type de contenu n’est pas pris en charge',
  tooManyNestedFields: 'Trop de champs imbriqués',
  tooManyRequests: 'Trop de tentatives. Veuillez réessayer plus tard.',
  internalError: 'Une erreur est survenue. Veuillez réessayer plus tard.',
  loginRequired: 'Veuillez vous connecter',
  wrongCredentials: 'Identifiants incorrects',
  invalidToken: 'Votre connexion n’est plus valide. Veuillez vous reconnecter.',
  expiredToken: 'Votre connexion a expiré. Veuillez vous reconnecter.',
  invalidCode: 'Ce code est incorrect ou a expiré',
  forbidden: 'Vous n’êtes pas autorisé à faire cela',
  notVerified: 'Veuillez d’abord vérifier votre adresse e-mail ou votre téléphone'
}

/** Translate your own model names here. They replace {name} above. */
export const names: Record<string, string> = {
  User: 'Utilisateur',
  Record: 'Enregistrement'
}
