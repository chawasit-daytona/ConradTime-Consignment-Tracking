/** Conrad Time's main website, where the contact channels are. */
export const CONRAD_TIME_URL = 'https://conradtime.com/'

export const LINE_OFFICIAL_ACCOUNT = {
  chatUrl: 'https://line.me/R/oaMessage/%40conradtime',
  profileUrl: 'https://page.line.me/nsc6856u',
} as const

/** Official channels: from the "Our digital channels" slide of the company deck, plus WhatsApp from the owner. */
export const CHANNEL_URLS = {
  whatsapp: 'https://api.whatsapp.com/send/?phone=66962564646&text&type=phone_number&app_absent=0',
  line: 'https://liff.line.me/1645278921-kWRPP32q/?accountId=conradtime',
  facebook: 'https://www.facebook.com/conradtime.watch',
  instagram: 'https://www.instagram.com/conradtime.watch/',
  youtube: 'https://www.youtube.com/@ConradTime',
  tiktok: 'https://www.tiktok.com/@conradtime',
  lemon8: 'https://s.lemon8-app.com/s/GgTNwfkMhe',
} as const
