import { afterEach, describe, expect, it, vi } from 'vitest';
import { addressToTakeAlong, browserLink, surroundingApp } from '@/utils/inAppBrowser';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36';

describe('the app around the page', () => {
  it.each([
    ['Instagram', `${IPHONE} Mobile/22F76 Instagram 400.0.0.29.70 (iPhone15,4; iOS 18_5; tr_TR)`],
    ['Instagram', `${ANDROID} Instagram 400.0.0.49.68 Android (35/15; 420dpi)`],
    ['Facebook', `${IPHONE} Mobile/22F76 [FBAN/FBIOS;FBAV/520.0.0.38.101;FBDV/iPhone15,4]`],
    ['Facebook', `${ANDROID} [FB_IAB/FB4A;FBAV/520.0.0.51.90;]`],
    ['Messenger', `${IPHONE} Mobile/22F76 [FBAN/MessengerForiOS;FBAV/510.0.0.30.108]`],
    ['TikTok', `${ANDROID} musical_ly_2024008030 AppName/musical_ly BytedanceWebview/d8a21c6`],
    ['TikTok', `${IPHONE} Mobile/22F76 musical_ly_40.8.0 BytedanceWebview/d8a21c6`],
    // Browsers, and the installed app, which has the user agent of one
    [null, `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`],
    [null, `${IPHONE} CriOS/140.0.7339.39 Mobile/15E148 Safari/604.1`],
    [null, `${IPHONE} Mobile/15E148`],
    [null, 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36']
  ])('is %s for %s', (app, agent) => {
    expect(surroundingApp(agent)).toBe(app);
  });
});

describe('the address to take along', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('keeps the invitation, the deck and the source, but nothing after a #', () => {
    window.history.replaceState({}, '', '/?code=WOLF&deck=Seer.1&utm_source=instagram#Intent;package=evil;end');
    expect(addressToTakeAlong()).toBe(`${window.location.origin}/?code=WOLF&deck=Seer.1&utm_source=instagram`);
  });

  it('brings a server of one’s own, and only that', () => {
    expect(addressToTakeAlong()).not.toContain('sb_');
    localStorage.setItem('PW_SUPABASE_URL', 'https://mine.supabase.co');
    localStorage.setItem('PW_SUPABASE_KEY', 'sb_publishable_mine');
    window.history.replaceState({}, '', '/?code=WOLF');
    const { searchParams } = new URL(addressToTakeAlong());
    expect(Object.fromEntries(searchParams)).toEqual({ code: 'WOLF', sb_url: 'https://mine.supabase.co', sb_key: 'sb_publishable_mine' });
  });

  it('still builds the address when localStorage throws SecurityError', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    window.history.replaceState({}, '', '/?code=WOLF');
    expect(addressToTakeAlong()).toBe(`${window.location.origin}/?code=WOLF`);
    vi.restoreAllMocks();
  });
});

describe('the link to the browser', () => {
  const address = 'https://pocketwerewolf.com.tr/?code=WOLF&utm_source=instagram';

  it('is an intent for any browser on Android', () => {
    for (const app of ['Instagram', 'Facebook', 'TikTok']) {
      expect(browserLink(address, app, ANDROID)).toBe('intent://pocketwerewolf.com.tr/?code=WOLF&utm_source=instagram#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end');
    }
  });

  it('is Instagram’s own on an iPhone, and Safari’s in the other apps', () => {
    const own = new URL(browserLink(address, 'Instagram', IPHONE));
    expect(own.protocol).toBe('instagram:');
    expect(own.searchParams.get('url')).toBe(address);
    expect(browserLink(address, 'TikTok', IPHONE)).toBe(`x-safari-${address}`);
  });
});
