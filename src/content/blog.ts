import type { Lang } from '../i18n';
import { blog as en, type BlogContent } from './blog.en';
import { blog as bg } from './blog.bg';

export type { BlogContent } from './blog.en';

const byLang: Record<Lang, BlogContent> = { en, bg };
export const getBlog = (lang: Lang): BlogContent => byLang[lang];
