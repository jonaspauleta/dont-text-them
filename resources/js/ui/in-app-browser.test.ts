import { describe, expect, it } from 'vite-plus/test';

import { isInAppBrowser } from './in-app-browser.ts';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko)';

const IN_APP: Record<string, string> = {
    'Instagram on iOS': `${IOS} Mobile/21E219 Instagram 345.0.2.5.108 (iPhone14,5; iOS 17_4; en_US; en-US; scale=3.00; 1170x2532; 6)`,
    'Instagram on Android': `${ANDROID} Chrome/124.0.6367.82 Mobile Safari/537.36 Instagram 345.0.0.34.108 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; en_US)`,
    'Facebook on iOS': `${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/450.0.0.38.108;FBBV/565298413;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.4;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]`,
    'Facebook on Android': `${ANDROID} Chrome/124.0.6367.82 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0.0.38.108;]`,
    Messenger: `${IOS} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/450.0.0.38.108;FBBV/565298413;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.4;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/5]`,
    'X on iOS': `${IOS} Mobile/15E148 Twitter for iPhone`,
    'X on Android': `${ANDROID} Chrome/124.0.6367.82 Mobile Safari/537.36 TwitterAndroid`,
    'TikTok on iOS': `${IOS} Mobile/15E148 musical_ly_34.0.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US`,
    'TikTok on Android': `${ANDROID} Chrome/124.0.6367.82 Mobile Safari/537.36 trill_340000 BytedanceWebview/d8a21c6`,
    'LinkedIn on iOS': `${IOS} Mobile/15E148 [LinkedInApp]/9.30.1457`,
    'Snapchat on iOS': `${IOS} Mobile/15E148 Snapchat/12.80.0.40 (iPhone14,5; iOS 17.4; gzip)`,
};

const BROWSERS: Record<string, string> = {
    'Safari on iOS': `${IOS} Version/17.4 Mobile/15E148 Safari/604.1`,
    'Chrome on iOS': `${IOS} CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1`,
    'Chrome on Android': `${ANDROID} Chrome/124.0.6367.82 Mobile Safari/537.36`,
    'Chrome on a desktop':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Firefox on a desktop': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:125.0) Gecko/20100101 Firefox/125.0',
    'Edge on Windows':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0',
    'no user agent at all': '',
};

describe('isInAppBrowser', () => {
    it.each(Object.entries(IN_APP))('knows %s', (_, userAgent) => {
        expect(isInAppBrowser(userAgent)).toBe(true);
    });

    it.each(Object.entries(BROWSERS))('leaves %s alone', (_, userAgent) => {
        expect(isInAppBrowser(userAgent)).toBe(false);
    });
});
