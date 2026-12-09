/**
 * Versão publicada dos Termos de Uso e da Política de Privacidade (landing: /termos e /privacidade).
 * Ao mudar o texto de forma relevante, atualize aqui para registrar o novo aceite no cadastro.
 */
export const TERMS_VERSION = '2026-11-10';

const landing = (process.env.NEXT_PUBLIC_LANDING_URL ?? 'http://localhost:4321').replace(/\/$/, '');

export const termsUrl = `${landing}/termos`;
export const privacyUrl = `${landing}/privacidade`;

/**
 * Política de Uso Aceitável (landing: /uso-aceitavel). Aceita pela empresa para ativar o modo
 * Produção; precisa bater com ACCEPTABLE_USE_VERSION da API.
 */
export const ACCEPTABLE_USE_VERSION = '2026-12-09';
export const acceptableUseUrl = `${landing}/uso-aceitavel`;
