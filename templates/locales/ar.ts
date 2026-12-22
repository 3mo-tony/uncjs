import { MessageKey } from './en'

export const messages: Record<MessageKey, string> = {
  notFound: 'غير موجود: {name}',
  alreadyExists: 'موجود بالفعل: {name}',
  duplicate: 'هذه القيمة مستخدمة بالفعل: {name}',
  invalid: 'قيمة غير صالحة: {name}',
  invalidInput: 'بعض البيانات المرسلة غير صالحة',
  invalidReference: 'يشير إلى سجل غير موجود، أو توجد سجلات أخرى تعتمد عليه',
  malformedRequest: 'تعذرت قراءة الطلب',
  routeNotFound: 'هذا العنوان غير موجود',
  payloadTooLarge: 'حجم الطلب كبير جدًا',
  unsupportedMediaType: 'نوع المحتوى هذا غير مدعوم',
  tooManyNestedFields: 'عدد كبير جدًا من الحقول المتداخلة',
  tooManyRequests: 'محاولات كثيرة جدًا. يرجى المحاولة لاحقًا.',
  internalError: 'حدث خطأ ما. يرجى المحاولة لاحقًا.',
  loginRequired: 'يرجى تسجيل الدخول',
  wrongCredentials: 'بيانات الدخول غير صحيحة',
  invalidToken: 'لم يعد تسجيل دخولك صالحًا. يرجى تسجيل الدخول مرة أخرى.',
  expiredToken: 'انتهت صلاحية تسجيل دخولك. يرجى تسجيل الدخول مرة أخرى.',
  invalidCode: 'هذا الرمز غير صحيح أو انتهت صلاحيته',
  forbidden: 'غير مسموح لك بالقيام بذلك',
  notVerified: 'يرجى تأكيد بريدك الإلكتروني أو رقم هاتفك أولًا'
}

/** Translate your own model names here. They replace {name} above. */
export const names: Record<string, string> = {
  User: 'المستخدم',
  Record: 'السجل'
}
