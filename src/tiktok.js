import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';

const avatarOf = u => u?.profilePicture?.url?.[0] || u?.avatarThumb?.url?.[0] || '';
const userOf = u => ({ id: u?.uniqueId || u?.userId || '', name: u?.nickname || u?.uniqueId || '???', avatar: avatarOf(u) });

/** Connecte un live TikTok et envoie des événements normalisés à onEvent(). Reconnexion auto. */
export function connectTikTok(username, onEvent, log = console.log) {
  let conn;
  let stopped = false;

  const start = async () => {
    conn = new TikTokLiveConnection(username, {
      enableExtendedGiftInfo: true,
      processInitialData: false,
      signApiKey: process.env.EULER_API_KEY || undefined,
    });

    conn.on(WebcastEvent.GIFT, d => {
      const giftType = d.giftDetails?.giftType;
      // Les cadeaux "streak" (type 1) arrivent plusieurs fois : on ne compte qu'à la fin
      if (giftType === 1 && !d.repeatEnd) return;
      const unit = d.giftDetails?.diamondCount || d.extendedGiftInfo?.diamond_count || 0;
      const count = d.repeatCount || 1;
      onEvent({ type: 'gift', user: userOf(d.user), coins: unit * count, count,
        giftName: d.giftDetails?.giftName || d.extendedGiftInfo?.name || 'Cadeau' });
    });
    conn.on(WebcastEvent.LIKE, d => onEvent({ type: 'like', user: userOf(d.user), count: d.likeCount || 1 }));
    conn.on(WebcastEvent.FOLLOW, d => onEvent({ type: 'follow', user: userOf(d.user) }));
    conn.on(WebcastEvent.SHARE, d => onEvent({ type: 'share', user: userOf(d.user) }));
    conn.on(WebcastEvent.MEMBER, d => onEvent({ type: 'join', user: userOf(d.user) }));
    conn.on(WebcastEvent.CHAT, d => onEvent({ type: 'chat', user: userOf(d.user), text: d.comment }));
    conn.on(WebcastEvent.STREAM_END, () => log('⛔ Le live est terminé.'));
    conn.on(WebcastEvent.DISCONNECTED, () => { log('⚠️  Déconnecté de TikTok, reconnexion dans 10 s…'); retry(); });

    try {
      const state = await conn.connect();
      log(`✅ Connecté au live de @${username} (room ${state.roomId})`);
    } catch (err) {
      log(`❌ Connexion impossible (@${username} est-il en live ?) : ${err?.message || err}`);
      retry();
    }
  };

  let retryTimer;
  const retry = () => {
    if (stopped) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(start, 10_000);
  };

  start();
  return { stop: () => { stopped = true; clearTimeout(retryTimer); conn?.disconnect().catch(() => {}); } };
}
