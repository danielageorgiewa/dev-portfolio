// Blog copy, Bulgarian. Index strings are word for word from Figma (275:117), the rest from
// Daniela's build note (Dec 2026).
import type { BlogContent } from './blog.en';

export const blog: BlogContent = {
  label: 'Блог',
  rssLabel: 'RSS',
  meta: { title: 'Блог · Даниела Георгиева' },
  index: {
    kicker: 'Write-ups по сигурност и бележки от събития',
    title: '<em>Блог</em>',
    lead: 'Write-ups от CTF и домашната ми лаборатория и бележки от обученията и събитията, на които ходя. Всичко офанзивно тук се случва в моята лаборатория или на платформи за практика.',
    all: 'Всички',
    topics: { 'write-ups': 'Write-ups', events: 'Събития и лекции' },
    rss: 'RSS',
    latest: 'Най-ново',
    read: 'Към публикацията',
    allPosts: 'Всички <em>публикации</em>',
    follow: {
      title: 'Следете блога',
      body: 'Новите публикации излизат по RSS и в LinkedIn профила ми.',
      rss: 'RSS',
      linkedin: 'LinkedIn',
    },
  },
  category: { 'write-up': 'Write-up', event: 'Събитие' },
  coverLabel: 'Lab',
  minutes: {
    read: (n) => `${n} мин четене`,
    short: (n) => `${n} мин`,
    long: (n) => (n === 1 ? '1 минута' : `${n} минути`),
  },
  post: {
    back: 'Всички публикации',
    published: 'Публикувано',
    readingTime: 'Време за четене',
    where: 'Къде',
    tools: 'Инструменти',
    onThisPage: 'На тази страница',
    sections: (n) => (n === 1 ? '1 раздел' : `${n} раздела`),
    labOnly: 'Само в лаборатория',
    labNote:
      'Всичко в тази публикация е направено в моята лаборатория или на платформа за практика. Тествайте само системи, които са ваши или за които имате писмено разрешение.',
    writtenBy: 'Автор',
    cv: 'Вижте CV-то ми',
    next: 'Следваща публикация',
    // The flag box is intentionally English-only (Daniela's call), even on BG routes.
    flag: {
      title: 'Paste the flag above to boost your jolly spirit!',
      label: 'Flag',
      placeholder: 'O24{...}',
      submit: 'Submit',
      success: 'Correct! Merry hacking.',
      wrong: 'Not quite. Check the format and try again.',
    },
  },
  home: {
    title: 'От <em>блога</em>',
    all: 'Всички публикации',
    writeUps: 'Към моите write-ups',
  },
};
