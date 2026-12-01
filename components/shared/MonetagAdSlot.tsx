'use client';

import React, { useEffect, useRef, useState } from 'react';

const FULLSCREEN_ZONES = ['12385885', '12385886'] as const;
const BANNER_ZONE = '12385888';

type Placement = 'feed' | 'reels';

interface MonetagManagerState {
  adsEnabled: boolean;
  placement: Placement | null;
  currentSlotHost: HTMLDivElement | null;
  lastSlotHost: HTMLDivElement | null;
  currentBannerHost: HTMLDivElement | null;
  lastFeedKey: string | null;
  lastReelsKey: string | null;
  lastBannerKey: string | null;
  observer: MutationObserver | null;
}

const manager: MonetagManagerState = {
  adsEnabled: false,
  placement: null,
  currentSlotHost: null,
  lastSlotHost: null,
  currentBannerHost: null,
  lastFeedKey: null,
  lastReelsKey: null,
  lastBannerKey: null,
  observer: null,
};

function isReactManaged(el: Element): boolean {
  const keys = Object.keys(el);
  return keys.some(
    (k) =>
      k.startsWith('__reactFiber') ||
      k.startsWith('__reactProps') ||
      k.startsWith('__reactContainer')
  );
}

function isExternalMonetagNode(el: Element): boolean {
  if (!(el instanceof HTMLElement || el instanceof SVGElement)) return false;
  const tag = el.tagName.toUpperCase();
  if (
    [
      'SCRIPT',
      'STYLE',
      'LINK',
      'META',
      'NOSCRIPT',
      'TITLE',
      'NEXT-ROUTE-ANNOUNCER',
      'HEAD',
      'BODY',
      'VIDEO',
      'AUDIO',
    ].includes(tag)
  ) {
    return false;
  }
  if (tag.includes('-') && tag !== 'INS') return false;
  if (el.id === 'rmix-app-root' || el.querySelector('#rmix-app-root')) return false;
  if (el.hasAttribute('data-rmix-monetag-node')) return false;
  if (isReactManaged(el)) return false;
  if (tag === 'A' && el.hasAttribute('download')) return false;

  if (tag === 'IFRAME' || tag === 'INS') return true;

  const styleAttr = (el.getAttribute('style') || '').toLowerCase();
  const hasShadow = Boolean((el as HTMLElement).shadowRoot);
  const htmlSample = el.outerHTML?.slice(0, 800) || '';
  if (
    el.hasAttribute('data-zone') ||
    /5gvci|n6wxm|nap5k|monetag|vignette/i.test(htmlSample) ||
    styleAttr.includes('fixed') ||
    styleAttr.includes('2147483') ||
    styleAttr.includes('all: initial') ||
    hasShadow
  ) {
    return true;
  }

  if (typeof window !== 'undefined') {
    const cs = window.getComputedStyle(el);
    const z = Number(cs.zIndex);
    if (cs.position === 'fixed' || (!Number.isNaN(z) && z >= 9999)) {
      return true;
    }
  }

  return false;
}

function looksLikeBannerNode(el: HTMLElement): boolean {
  const htmlSample = (el.outerHTML?.slice(0, 1200) || '') + (el.innerText || '');
  if (/nap5k/i.test(htmlSample) || el.getAttribute('data-zone') === BANNER_ZONE) {
    return true;
  }

  const rect = el.getBoundingClientRect();
  const cs = typeof window !== 'undefined' ? window.getComputedStyle(el) : null;
  const styleAttr = (el.getAttribute('style') || '').toLowerCase();

  // Closed shadow hosts often have 0x0 outer box and `all: initial`
  if (
    rect.height === 0 &&
    rect.width === 0 &&
    (styleAttr.includes('all: initial') || el.children.length === 0) &&
    manager.placement === 'reels' &&
    manager.currentBannerHost &&
    !manager.currentSlotHost
  ) {
    return true;
  }

  // Horizontal notification/push banner card (like unused bonus card)
  if (
    rect.height > 0 &&
    rect.height <= 220 &&
    rect.width > 0 &&
    rect.width <= window.innerWidth + 4 &&
    !(cs?.backgroundColor && cs.backgroundColor.includes('rgba') && rect.height > 260)
  ) {
    return true;
  }

  return false;
}

function containNodeInHost(node: HTMLElement, host: HTMLElement, mode: 'banner' | 'fullscreen') {
  node.setAttribute('data-rmix-monetag-node', 'true');
  node.setAttribute('data-rmix-monetag-kind', mode);

  if (mode === 'banner') {
    node.style.setProperty('position', 'relative', 'important');
    node.style.setProperty('top', 'auto', 'important');
    node.style.setProperty('bottom', 'auto', 'important');
    node.style.setProperty('left', 'auto', 'important');
    node.style.setProperty('right', 'auto', 'important');
    node.style.setProperty('width', '100%', 'important');
    node.style.setProperty('max-width', '100%', 'important');
    node.style.setProperty('margin', '0', 'important');
    node.style.setProperty('transform', 'none', 'important');
    node.style.setProperty('z-index', '25', 'important');
  } else {
    node.style.setProperty('max-width', '100%', 'important');
    node.style.setProperty('max-height', '100%', 'important');
    node.style.setProperty('z-index', '20', 'important');
    const cs = window.getComputedStyle(node);
    if (cs.position === 'fixed') {
      node.style.setProperty('inset', '0', 'important');
      node.style.setProperty('width', '100%', 'important');
      node.style.setProperty('height', '100%', 'important');
    }
  }

  if (node.parentElement !== host) {
    host.appendChild(node);
  }
}

function routeMonetagNode(el: HTMLElement) {
  if (!manager.adsEnabled || !manager.placement) {
    el.remove();
    return;
  }

  const isBanner = looksLikeBannerNode(el);

  if (manager.placement === 'reels') {
    if (isBanner && manager.currentBannerHost && document.contains(manager.currentBannerHost)) {
      containNodeInHost(el, manager.currentBannerHost, 'banner');
      return;
    }

    const slotTarget =
      (manager.currentSlotHost && document.contains(manager.currentSlotHost)
        ? manager.currentSlotHost
        : null) ||
      (manager.lastSlotHost && document.contains(manager.lastSlotHost)
        ? manager.lastSlotHost
        : null);

    if (slotTarget) {
      containNodeInHost(el, slotTarget, 'fullscreen');
      return;
    }

    if (manager.currentBannerHost && document.contains(manager.currentBannerHost) && isBanner) {
      containNodeInHost(el, manager.currentBannerHost, 'banner');
      return;
    }

    // Never allow Monetag ads to float over the app header/nav outside their slot
    el.remove();
    return;
  }

  if (manager.placement === 'feed') {
    const slotTarget =
      (manager.currentSlotHost && document.contains(manager.currentSlotHost)
        ? manager.currentSlotHost
        : null) ||
      (manager.lastSlotHost && document.contains(manager.lastSlotHost)
        ? manager.lastSlotHost
        : null);

    if (slotTarget) {
      containNodeInHost(el, slotTarget, 'fullscreen');
      return;
    }

    el.remove();
  }
}

function sweepExternalTopLevelAds() {
  if (typeof document === 'undefined') return;
  const parents = [document.body, document.documentElement].filter(Boolean) as Element[];
  for (const parent of parents) {
    Array.from(parent.children).forEach((child) => {
      if (isExternalMonetagNode(child) && child instanceof HTMLElement) {
        routeMonetagNode(child);
      }
    });
  }
}

function ensureObserver() {
  if (typeof document === 'undefined' || manager.observer) return;

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach((added) => {
        if (added instanceof Element && isExternalMonetagNode(added) && added instanceof HTMLElement) {
          routeMonetagNode(added);
        }
      });
    }
  });

  if (document.body) {
    observer.observe(document.body, { childList: true });
  }
  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true });
  }
  manager.observer = observer;
}

function disconnectObserver() {
  if (manager.observer) {
    manager.observer.disconnect();
    manager.observer = null;
  }
}

function removeZoneScripts(zones: readonly string[]) {
  if (typeof document === 'undefined') return;
  zones.forEach((z) => {
    document
      .querySelectorAll(
        `script[data-rmix-zone="${z}"], script[data-zone="${z}"]`
      )
      .forEach((el) => el.remove());
  });
}

function injectFullscreenZones(slotKey: string, placement: Placement) {
  if (typeof document === 'undefined') return;
  const target =
    [document.documentElement, document.body].filter(Boolean).pop() || document.body;
  if (!target) return;

  const prevKey = placement === 'feed' ? manager.lastFeedKey : manager.lastReelsKey;
  if (prevKey === slotKey) return;

  if (placement === 'feed') {
    manager.lastFeedKey = slotKey;
  } else {
    manager.lastReelsKey = slotKey;
  }

  ensureObserver();
  removeZoneScripts(FULLSCREEN_ZONES);

  const s1 = document.createElement('script');
  s1.src = 'https://5gvci.com/act/files/tag.min.js?z=12385885';
  s1.async = true;
  s1.setAttribute('data-cfasync', 'false');
  s1.setAttribute('data-rmix-zone', '12385885');
  target.appendChild(s1);

  const s2 = document.createElement('script');
  s2.dataset.zone = '12385886';
  s2.src = 'https://n6wxm.com/vignette.min.js';
  s2.async = true;
  s2.setAttribute('data-rmix-zone', '12385886');
  target.appendChild(s2);

  setTimeout(sweepExternalTopLevelAds, 120);
  setTimeout(sweepExternalTopLevelAds, 600);
}

function injectReelsBannerZone(bannerKey: string) {
  if (typeof document === 'undefined') return;
  if (manager.placement !== 'reels' || !manager.adsEnabled) return;
  if (manager.lastBannerKey === bannerKey) return;

  const target =
    [document.documentElement, document.body].filter(Boolean).pop() || document.body;
  if (!target) return;

  manager.lastBannerKey = bannerKey;
  ensureObserver();
  removeZoneScripts([BANNER_ZONE]);

  const s3 = document.createElement('script');
  s3.dataset.zone = '12385888';
  s3.src = 'https://nap5k.com/tag.min.js';
  s3.async = true;
  s3.setAttribute('data-rmix-zone', '12385888');
  target.appendChild(s3);

  setTimeout(sweepExternalTopLevelAds, 120);
  setTimeout(sweepExternalTopLevelAds, 600);
}

export function cleanupMonetagAds() {
  if (typeof document === 'undefined') return;

  manager.adsEnabled = false;
  manager.placement = null;
  manager.currentSlotHost = null;
  manager.lastSlotHost = null;
  manager.currentBannerHost = null;
  manager.lastFeedKey = null;
  manager.lastReelsKey = null;
  manager.lastBannerKey = null;
  disconnectObserver();

  try {
    document.querySelectorAll('script[data-rmix-zone]').forEach((el) => {
      el.remove();
    });
    document.querySelectorAll('[data-rmix-monetag-node="true"]').forEach((el) => {
      el.remove();
    });

    const selectors = [
      '[data-zone="12385885"]',
      '[data-zone="12385886"]',
      '[data-zone="12385888"]',
      'script[src*="5gvci.com"]',
      'script[src*="n6wxm.com"]',
      'script[src*="nap5k.com"]',
      'iframe[src*="5gvci.com"]',
      'iframe[src*="n6wxm.com"]',
      'iframe[src*="nap5k.com"]',
    ];
    document.querySelectorAll(selectors.join(',')).forEach((el) => {
      el.remove();
    });
  } catch {
    // Ignore DOM cleanup errors
  }
}

interface ReelsProfileBannerAdProps {
  isActive: boolean;
  adsEnabled: boolean;
  triggerKey?: number;
}

export function ReelsProfileBannerAd({
  isActive,
  adsEnabled,
  triggerKey = 1,
}: ReelsProfileBannerAdProps) {
  const bannerHostRef = useRef<HTMLDivElement>(null);
  const [hasBannerNode, setHasBannerNode] = useState(false);

  useEffect(() => {
    const host = bannerHostRef.current;
    if (!host || typeof MutationObserver === 'undefined') return;

    const updateHasNode = () => {
      setHasBannerNode(host.children.length > 0);
    };
    updateHasNode();

    const localObs = new MutationObserver(updateHasNode);
    localObs.observe(host, { childList: true });
    return () => localObs.disconnect();
  }, []);

  useEffect(() => {
    if (!adsEnabled) {
      if (bannerHostRef.current) {
        bannerHostRef.current.innerHTML = '';
      }
      if (manager.currentBannerHost === bannerHostRef.current) {
        manager.currentBannerHost = null;
      }
      return;
    }

    if (!isActive) {
      if (manager.currentBannerHost === bannerHostRef.current) {
        manager.currentBannerHost = null;
      }
      return;
    }

    const host = bannerHostRef.current;
    if (!host) return;

    manager.adsEnabled = true;
    manager.placement = 'reels';
    manager.currentBannerHost = host;
    ensureObserver();

    // Adopt any active banner node from a previous reel or top-level DOM
    document.querySelectorAll('[data-rmix-monetag-kind="banner"]').forEach((node) => {
      if (node instanceof HTMLElement && node.parentElement !== host) {
        containNodeInHost(node, host, 'banner');
      }
    });

    sweepExternalTopLevelAds();
    injectReelsBannerZone(`reels-banner:${triggerKey}`);

    return () => {
      if (manager.currentBannerHost === host) {
        manager.currentBannerHost = null;
      }
    };
  }, [isActive, adsEnabled, triggerKey]);

  return (
    <div
      ref={bannerHostRef}
      data-rmix-reel-banner-host={isActive ? 'active' : 'inactive'}
      style={{ transform: 'translateZ(0)' }}
      className={
        hasBannerNode
          ? 'relative w-full min-h-[84px] mb-2 rounded-xl overflow-hidden border border-white/15 bg-black/70 backdrop-blur-md shadow-xl z-20'
          : 'relative w-full h-0 overflow-hidden'
      }
    />
  );
}

interface MonetagAdSlotProps {
  placement: Placement;
  slotNumber: number;
  adsEnabled: boolean;
  isDarkMode?: boolean;
  rootRef?: React.RefObject<HTMLDivElement | null>;
  onSlotVisible?: (slotNumber: number) => void;
}

export default function MonetagAdSlot({
  placement,
  slotNumber,
  adsEnabled,
  isDarkMode = true,
  rootRef,
  onSlotVisible,
}: MonetagAdSlotProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const adHostRef = useRef<HTMLDivElement>(null);
  const onSlotVisibleRef = useRef(onSlotVisible);
  onSlotVisibleRef.current = onSlotVisible;
  const [isVisible, setIsVisible] = useState(false);
  const [hasAdNode, setHasAdNode] = useState(false);
  const effectiveVisible = adsEnabled && isVisible;

  useEffect(() => {
    const host = adHostRef.current;
    if (!host || typeof MutationObserver === 'undefined') return;

    const updateHasAd = () => {
      setHasAdNode(host.children.length > 0);
    };
    updateHasAd();

    const localObs = new MutationObserver(updateHasAd);
    localObs.observe(host, { childList: true });
    return () => localObs.disconnect();
  }, []);

  useEffect(() => {
    if (!adsEnabled) {
      if (adHostRef.current) {
        adHostRef.current.innerHTML = '';
      }
      cleanupMonetagAds();
      return;
    }

    const node = slotRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const intersecting = Boolean(entry && entry.isIntersecting);
        setIsVisible(intersecting);
      },
      {
        root: rootRef?.current ?? null,
        threshold: placement === 'reels' ? 0.45 : 0.2,
      }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [adsEnabled, placement, rootRef]);

  useEffect(() => {
    const host = adHostRef.current;
    if (!effectiveVisible || !host) {
      if (manager.currentSlotHost === host) {
        manager.currentSlotHost = null;
      }
      return;
    }

    manager.adsEnabled = true;
    manager.placement = placement;
    manager.currentSlotHost = host;
    manager.lastSlotHost = host;

    onSlotVisibleRef.current?.(slotNumber);
    injectFullscreenZones(`${placement}:${slotNumber}`, placement);
    sweepExternalTopLevelAds();

    return () => {
      if (manager.currentSlotHost === host) {
        manager.currentSlotHost = null;
      }
    };
  }, [effectiveVisible, placement, slotNumber]);

  useEffect(() => {
    return () => {
      const remainingSlots = document.querySelectorAll('[data-rmix-ad-slot="true"]').length;
      if (remainingSlots <= 1) {
        cleanupMonetagAds();
      }
    };
  }, []);

  if (placement === 'reels') {
    return (
      <div
        ref={slotRef}
        data-rmix-ad-slot="true"
        data-ad-placement={placement}
        data-ad-slot-number={slotNumber}
        data-ad-zones={FULLSCREEN_ZONES.join(',')}
        className="w-full h-full min-h-[calc(100vh-3.5rem-4rem)] flex flex-col rounded-2xl border border-zinc-800 bg-zinc-950 overflow-hidden relative shadow-2xl"
      >
        <div className="px-4 py-2 border-b border-zinc-800/70 flex items-center justify-between bg-zinc-900/60 shrink-0 z-10">
          <span className="text-[10px] text-zinc-400 uppercase tracking-widest font-semibold">
            Advertisement
          </span>
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
            Sponsored
          </span>
        </div>

        <div className="relative flex-1 w-full h-full overflow-hidden flex items-center justify-center">
          {!hasAdNode && (
            <div className="pointer-events-none select-none text-center px-6 space-y-1.5">
              <span className="text-xs text-zinc-500 uppercase tracking-widest block font-semibold">
                Advertisement
              </span>
            </div>
          )}
          <div
            ref={adHostRef}
            data-rmix-ad-host={isVisible ? 'reels-active' : 'reels'}
            style={{ transform: 'translateZ(0)' }}
            className="absolute inset-0 w-full h-full overflow-hidden flex items-center justify-center"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={slotRef}
      data-rmix-ad-slot="true"
      data-ad-placement={placement}
      data-ad-slot-number={slotNumber}
      data-ad-zones={FULLSCREEN_ZONES.join(',')}
      className={`mx-4 my-3 rounded-2xl border overflow-hidden relative ${
        isDarkMode
          ? 'bg-zinc-900/40 border-zinc-800/70'
          : 'bg-zinc-50 border-zinc-200'
      }`}
    >
      <div
        className={`px-3 py-1.5 border-b text-center ${
          isDarkMode ? 'border-zinc-800/70' : 'border-zinc-200'
        }`}
      >
        <span className="text-[10px] text-zinc-500 uppercase tracking-widest block">
          Advertisement
        </span>
      </div>

      <div
        className={`relative w-full overflow-hidden flex items-center justify-center ${
          hasAdNode ? 'min-h-[260px] max-h-[500px]' : 'min-h-[120px]'
        }`}
      >
        {!hasAdNode && (
          <span className="pointer-events-none select-none text-[10px] text-zinc-500 uppercase tracking-widest">
            Sponsored Ad
          </span>
        )}
        <div
          ref={adHostRef}
          data-rmix-ad-host={isVisible ? 'feed-active' : 'feed'}
          style={{ transform: 'translateZ(0)' }}
          className="absolute inset-0 w-full h-full overflow-hidden flex items-center justify-center"
        />
      </div>
    </div>
  );
}
