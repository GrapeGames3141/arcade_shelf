/* The Arcade Shelf browser: the web outside of the shelf. The same on every platform.
 *
 * Here is what the gate in the app has to know ("The gate" in browser/README.md): who is asked about a site, which kinds of sites
 * are closed for kids, and where the safe search of a search engine cannot be switched off. All of it travels to the app with the
 * settings, so a better list needs no new app. Then the search engines, and the words for a page that stays closed.
 */
window.shelfWeb = (() => {
  'use strict';

  // ---------- who knows dangerous and adult sites ----------
  // Free services that anybody may ask, like a name server. They get the name of a site: no page, no search, nothing about who asks.
  // "main": it knows everything that matters. "h2": it speaks only HTTP/2. "s": how each of them says no. A number is a code of
  // "extended DNS errors" (RFC 8914), "0" the empty address 0.0.0.0.
  const CLOUDFLARE = { u: 'https://family.cloudflare-dns.com/dns-query', main: true, s: { 16: 'bad', 17: 'adult', 0: 'bad' } };
  const ADGUARD = { u: 'https://family.adguard-dns.com/dns-query', main: true, s: { '94.140.14.33': 'bad', '94.140.14.35': 'adult', '94.140.14.36': 'adult', 17: 'ad', 0: 'ad' } };
  const QUAD9 = { u: 'https://dns.quad9.net/dns-query', h2: true, s: { 17: 'bad' } };
  const SECURE = { u: 'https://security.cloudflare-dns.com/dns-query', main: true, s: { 16: 'bad', 17: 'bad', 0: 'bad' } };       // for a parent: only what is dangerous
  const NO_ADS = { ...ADGUARD, s: Object.fromEntries(Object.entries(ADGUARD.s).filter(([, why]) => why !== 'ad')) };

  // ---------- kinds of sites that those services do not sort out ----------
  // Only the big ones: no list is complete. "name.*" stands for that name under every ending.
  const list = text => text.split(/\s+/).filter(Boolean);
  const KINDS = {
    social: list(`facebook.com fb.com instagram.com threads.net threads.com messenger.com whatsapp.com snapchat.com tiktok.com x.com twitter.com reddit.com redd.it discord.com discord.gg
      discordapp.com pinterest.* tumblr.com bsky.app mastodon.social telegram.org t.me vk.com ok.ru weibo.com quora.com 4chan.org 4channel.org 8kun.top kik.com ome.tv omegle.com chatroulette.com
      monkey.app emeraldchat.com yubo.live bereal.com ask.fm ngl.link lemon8-app.com imgur.com 9gag.com ifunny.co deviantart.com tinder.com bumble.com badoo.com hinge.co okcupid.com pof.com grindr.com`),
    video: list('youtube.com youtu.be youtube-nocookie.com youtubekids.com twitch.tv kick.com vimeo.com dailymotion.com rumble.com bitchute.com odysee.com bilibili.com bilibili.tv likee.video kwai.com'),
    ai: list(`chatgpt.com openai.com claude.ai gemini.google.com copilot.microsoft.com character.ai c.ai poe.com perplexity.ai grok.com x.ai meta.ai deepseek.com chat.mistral.ai duck.ai you.com
      replika.com replika.ai chai-research.com janitorai.com crushon.ai spicychat.ai candy.ai polybuzz.ai talkie-ai.com kindroid.ai nomi.ai pi.ai`),
    // Search engines whose safe search a page can switch off again.
    search: list(`search.yahoo.com search.yahoo.co.jp yandex.* ya.ru baidu.com sogou.com so.com ask.com search.aol.com dogpile.com startpage.com qwant.com swisscows.com mojeek.com gibiru.com metager.org
      metager.de presearch.com lycos.com excite.com webcrawler.com info.com search.com lukol.com search.naver.com search.seznam.cz kagi.com yep.com tineye.com ipv4.google.com ipv6.google.com`),
    // They show the pages of other sites under their own name, so nobody can check those.
    way: list(`translate.goog translatetheweb.com microsofttranslator.com web.archive.org archive.ph archive.today archive.is archive.li archive.vn archive.fo archive.md cc.bingj.com webcache.googleusercontent.com
      croxyproxy.com croxyproxy.net croxyproxy.rocks croxy.network croxy.org proxysite.com proxysite.cloud hide.me hidester.com kproxy.com 4everproxy.com blockaway.net proxyium.com genmirror.com
      vpnbook.com whoer.net filterbypass.me hidemyass.com zend2.com proxfree.com megaproxy.com anonymouse.org 12ft.io browserling.com hyperbeam.com titaniumnetwork.org textise.net r.jina.ai`),
  };

  // Chats with a computer at the address of a search engine. The gate cannot tell them from the search, so the play layer closes them (play.js).
  const CHATS = ['^https://www\\.google\\.[a-z.]+/(ai|aimode)\\b', '^https://www\\.google\\.[a-z.]+/search\\?(.*&)?udm=50\\b', '^https://www\\.bing\\.com/(chat|copilotsearch)\\b', '^https://([a-z]+\\.)?duckduckgo\\.com/(chat|aichat|duckchat|\\?(.*&)?ia=(ai)?chat)\\b'];

  // The same sites at an address where nobody can switch the safe search off. Their makers offer these for schools.
  const SAFE = [['www.google.*', 'forcesafesearch.google.com'], ['www.bing.com', 'strict.bing.com'], ...['duckduckgo.com', 'www.duckduckgo.com', 'noai.duckduckgo.com'].map(h => [h, 'safe.duckduckgo.com']),
    ...['www.youtube.com', 'm.youtube.com', 'youtubei.googleapis.com', 'youtube.googleapis.com', 'www.youtube-nocookie.com'].map(h => [h, 'restrict.youtube.com']),
    ['search.brave.com', 'safesearch.brave.com'], ['www.ecosia.org', 'strict-safe-search.ecosia.org'], ['pixabay.com', 'safesearch.pixabay.com']];

  // ---------- search engines ----------
  // "q" is its page for some words, "kids" the same with the strict setting, and with as little written by AI as it offers: "noai" is made for
  // that, udm=14 shows only what was found on the web, and "-ai" after the words is how Bing does it. "at": where its own pages are. "k": what a
  // parent should know about it.
  const LOCKED = 'Its safe search is locked at the strictest setting', WRITTEN = '. But above the results it can show advertisements and answers written by AI, and those are sometimes wrong. So far it has no lock for that.';
  const ENGINES = {
    kiddle: { n: 'Kiddle', t: 'Made for children, with big pictures', at: ['kiddle.co'], q: 'https://www.kiddle.co/s.php?q=%s' },
    duck: { n: 'DuckDuckGo', t: 'Keeps no record of who searches', at: ['duckduckgo.com'], q: 'https://duckduckgo.com/?q=%s', kids: 'https://noai.duckduckgo.com/?q=%s&kp=1', k: LOCKED + ', and answers written by AI are switched off. Above the results it can show advertisements.' },
    google: { n: 'Google', t: 'The best known', at: ['www.google.com', 'consent.google.com'], q: 'https://www.google.com/search?q=%s', kids: 'https://www.google.com/search?q=%s&safe=active&udm=14', k: LOCKED + WRITTEN },
    bing: { n: 'Bing', t: 'From Microsoft', at: ['www.bing.com'], q: 'https://www.bing.com/search?q=%s', kids: 'https://www.bing.com/search?q=%s+-ai&adlt=strict', k: LOCKED + WRITTEN },
  };
  const engine = (name, or) => ENGINES[name] || ENGINES[or];
  /** The first page of a search. */
  const search = (e, words, kid) => (kid && e.kids || e.q).replace('%s', () => encodeURIComponent(words));

  const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, '').replace(/\.$/, ''); } catch (_) { return ''; } };
  const inside = (host, some) => some.some(h => h.endsWith('.*') ? ('.' + host).includes('.' + h.slice(0, -1)) : host === h || host.endsWith('.' + h));
  /** The words of a search, if this is the address of one, by any of these engines. */
  function searched(url) {
    try { const u = new URL(url), e = Object.values(ENGINES).find(x => inside(u.hostname.replace(/^m\./, 'www.'), x.at)); return e && u.pathname === new URL(e.q).pathname && (u.searchParams.get('q') || '').replace(/ -ai$/, '') || ''; } catch (_) { return ''; }
  }

  /** An address, as somebody types it into a search, or null. "volcano.jpg" and "node.js" are words. */
  function typed(text) {
    const t = text.trim(); if (/\s/.test(t)) return null;
    if (!/^https?:\/\//i.test(t) && (!/^[^\/?#@]+\.[a-z]{2,24}(:\d+)?([\/?#]|$)/i.test(t) || /^[^\/]+\.(js|ts|css|html?|txt|pdf|docx?|xlsx?|zip|exe|apk|mp[34]|wav|jpe?g|png|gif|svg|webp)$/i.test(t))) return null;
    try { const u = new URL(/^https?:/i.test(t) ? t : 'https://' + t); return u.hostname ? u : null; } catch (_) { return null; }
  }

  // ---------- for the gate ----------
  const FAMILY = [CLOUDFLARE, ADGUARD, QUAD9];
  /** What parents have decided, in the words of the app (browser/README.md). "lib" is all that the shelf keeps. "reach" is 0 in an app without a gate, whatever they have chosen somewhere else. */
  function gate({ kid, set, trust }, reach = kid.reach) {
    const test = window.shelfTest || {}, mine = ask => test.ask ? test.ask(ask) : ask, more = { home: !!test.home, plain: !!test.plain };         // only a test sets it: pretend services, and pages without https
    if (!kid.on) return { reach: 3, ask: set.guard === false ? [] : mine([SECURE, QUAD9]), to: [], no: {}, ok: [], trust, ...more };
    const no = { never: kid.never, way: KINDS.way, search: KINDS.search }; for (const k of ['social', 'video', 'ai']) if (!kid.open.includes(k)) no[k] = KINDS[k];
    return { reach, ask: mine(kid.open.includes('ad') ? [CLOUDFLARE, NO_ADS, QUAD9] : FAMILY), to: SAFE, no, ok: reach ? engine(kid.engine, 'kiddle').at : [], trust: kid.trust, ...more };
  }
  /** The services as they are asked about one site, for a parent who wants to know. */
  const family = () => (window.shelfTest && window.shelfTest.ask || (x => x))(FAMILY);

  // ---------- words for a page that stays closed ----------
  const WORDS = {
    list: ['Not on your list', 'This page is on %s. A parent has to allow it first.'],
    never: ['A parent has closed this', '%s stays closed.'],
    bad: ['This site is dangerous', '%s is known for stealing passwords or for harming devices. It stays closed.'],
    adult: ['Not for children', 'The safety check says that %s is not for children.'],
    ad: ['That was an advertisement', 'It wanted to open %s. It stays closed.'],
    social: ['Social media is closed', 'On %s strangers can write to you. A parent has to allow it first.'],
    video: ['Videos are closed', '%s has videos of every kind. A parent has to allow it first.'],
    ai: ['AI chats are closed', 'On %s a computer talks to you. A parent has to allow it first.'],
    chat: ['AI chats are closed', 'Here a computer would talk to you. Go back to what the search has found.'],
    search: ['Another search engine', '%s cannot be made safe for children. Use the search on your shelf.'],
    way: ['This page hides where it leads', '%s shows the pages of other sites, so nobody can check them.'],
    home: ['This cannot be checked', '%s is not the name of a website. A parent has to allow it first.'],
    net: ['Not checked yet', 'The safety check does not answer, so %s stays closed. Try again in a moment.'],
  };
  const words = (why, host) => { const [title, text] = WORDS[why] || WORDS.list; return [title, text.replace('%s', () => host)]; };
  /** The same in two words, for lists. */
  const SHORT = { bad: 'Dangerous', adult: 'Not for children', social: 'Social media', video: 'Videos', ai: 'AI chat', search: 'Another search engine', way: 'Hides where it leads', home: 'Cannot be checked', never: 'Closed by you' };

  return { ENGINES, KINDS, CHATS, WORDS, SHORT, FAMILY, engine, search, searched, typed, hostOf, inside, gate, family, words };
})();
