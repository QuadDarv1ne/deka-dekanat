import type { RequestKind } from './request.types.ts';

interface RequestTemplate {
  kind: RequestKind;
  label: string;
  description: string;
  text: string;
  hint: string;
}

export const requestTemplates = {
  study: {
    kind: 'study',
    label: 'Об обучении',
    description: 'Подтвердить, что вы учитесь в вузе.',
    text: 'Справка для предоставления по месту требования. Нужен один экземпляр.',
    hint:
      'Укажите организацию, куда понесёте справку (работодатель, посольство, банк). При необходимости добавьте срок, когда документ нужен на руках.'
  },
  scholarship: {
    kind: 'scholarship',
    label: 'О стипендии',
    description: 'Запросить сведения о назначенной стипендии.',
    text: 'Справка о назначенной стипендии для предоставления по месту требования.',
    hint:
      'Напишите период, за который нужны сведения (например, осенний семестр 2026/2027 или календарные месяцы). Если справка для третьего лица — кратко укажите цель.'
  },
  tax: {
    kind: 'tax',
    label: 'Для налоговой',
    description: 'Запросить справку для налогового органа.',
    text: 'Справка об оплате обучения для предоставления в налоговый орган.',
    hint:
      'Укажите календарный год, за который нужна справка об оплате, число экземпляров и ФИО плательщика, если в справке должны быть не только ваши данные.'
  }
} satisfies Record<string, RequestTemplate>;

export const isRequestTemplate = (value: string): value is keyof typeof requestTemplates =>
  Object.hasOwn(requestTemplates, value);
