function indianAmount(value) {
  const [whole, part] = Math.abs(value).toFixed(2).split('.');
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const text = (head ? `${head},` : '') + whole.slice(-3);
  return `${text}${part === '00' ? '' : `.${part}`}`;
}

function coinWord(value) {
  return Math.abs(value) === 1 ? 'coin' : 'coins';
}

// 124000 paise -> "1,240 coins" (1 coin = 1 rupee)
export function coins(paise) {
  const value = paise / 100;
  return `${paise < 0 ? '−' : ''}${indianAmount(value)} ${coinWord(value)}`;
}

export function coinsFromRupees(n) {
  const value = Number(n) || 0;
  return `${indianAmount(value)} ${coinWord(value)}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Always shows the date in India
export function shortDate(iso) {
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

// "14062001" -> "14/06/2001" while typing
export function typeDate(text) {
  const n = text.replace(/\D/g, '').slice(0, 8);
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/');
}

// "14/06/2001" -> "2001-06-14", or null when it is not finished
export function toServerDate(text) {
  const m = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

export const TYPE_NAMES = {
  post_video: 'Post our video',
  story_24h: '24-hour story',
  make_reel: 'Reel',
  facebook_post: 'Facebook post',
  whatsapp_clip: 'WhatsApp clip',
  snapchat_story: 'Snapchat story',
  comment: 'Comment in app',
  youtube_feedback: 'YouTube feedback',
};

export const PLATFORM_NAMES = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  snapchat: 'Snapchat',
  youtube: 'YouTube',
};

export const STATUS_NAMES = {
  taken: 'In progress',
  waiting: 'In review',
  approved: 'Approved',
  sent_back: 'Sent back',
};

export const WORK_KIND = {
  post_video: 'Reel',
  story_24h: 'Story',
  make_reel: 'Reel',
  facebook_post: 'Post',
  whatsapp_clip: 'Clip',
  snapchat_story: 'Story',
  comment: 'Comment',
  youtube_feedback: 'Feedback',
};
