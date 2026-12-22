import { site } from '../site.config';
import { defaultLang, type Lang } from './i18n';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Site-internal path with the deploy base applied. `path` starts with a slash. */
export const href = (path: string) => `${base}${path}`;

/** Path of a page in one language, without the deploy base. */
export const langPath = (lang: Lang, path: string) => (lang === defaultLang ? path : `/${lang}${path}`);

/** Absolute URL, for metadata, feeds and anything that leaves the site. */
export const absolute = (path: string) => new URL(href(path), import.meta.env.SITE).href;

/** Only the production host should be indexed; previews and mirrors should not. */
export const isProductionHost = new URL(import.meta.env.SITE).host === site.domain;
