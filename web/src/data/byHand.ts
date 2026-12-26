import type { TextKey } from '../i18n/texts'

/**
 * Purchases that people already share without NESTRA. They are real and none of them has anything to do with it.
 * Each page was opened on 25 December 2026. More cases and their limits are in docs/business-model.md
 * ("Who does this by hand today").
 *
 * - UNNE: the students pooled money for leftover denim. The university's site did not answer that day, so the
 *   link is the copy that the Internet Archive keeps of the same page.
 * - Olavarría: seven workers, second fabric purchase of 2026, organized by the municipality.
 * - Rugs: 25 yards for 625 dollars with delivery, "up to" 43.50 a yard one at a time. The post does not say
 *   where the group is nor who paid first, so the page does not say it either.
 */
export const BY_HAND: { where: TextKey; what: TextKey; source: TextKey; href: string }[] = [
  {
    where: 'byHandUnne', what: 'byHandUnneText', source: 'byHandUnneLink',
    href: 'https://web.archive.org/web/20260819145805/https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa/',
  },
  {
    where: 'byHandOlavarria', what: 'byHandOlavarriaText', source: 'byHandOlavarriaLink',
    href: 'https://enlineanoticias.com.ar/ciudad/realizaron-una-nueva-compra-conjunta-de-telas-para-productoras-textiles-de-olavarria/',
  },
  { where: 'byHandRugs', what: 'byHandRugsText', source: 'byHandRugsLink', href: 'https://ajournalofdays.blogspot.com/2025/05/primitive-linen.html' },
]
