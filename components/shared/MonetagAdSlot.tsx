'use client';

import React, { useEffect, useRef, useState } from 'react';

const AD_ZONES = ['12385885', '12385886', '12385888'];

export function cleanupMonetagAds() {
  if (typeof document === 'undefined') return;

  try {
    document.querySelectorAll('script[data-rmix-zone]').forEach((el) => {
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

function injectMonetagScripts() {
  if (typeof document === 'undefined') return;
  const target =
    [document.documentElement, document.body].filter(Boolean).pop() || document.body;
  if (!target) return;

  if (!document.querySelector('script[data-rmix-zone="12385885"]')) {
    const s1 = document.createElement('script');
    s1.src = 'https://5gvci.com/act/files/tag.min.js?z=12385885';
    s1.async = true;
    s1.setAttribute('data-cfasync', 'false');
    s1.setAttribute('data-rmix-zone', '12385885');
    target.appendChild(s1);
  }

  if (!document.querySelector('script[data-rmix-zone="12385886"]')) {
    const s2 = document.createElement('script');
    s2.dataset.zone = '12385886';
    s2.src = 'https://n6wxm.com/vignette.min.js';
    s2.async = true;
    s2.setAttribute('data-rmix-zone', '12385886');
    target.appendChild(s2);
  }

  if (!document.querySelector('script[data-rmix-zone="12385888"]')) {
    const s3 = document.createElement('script');
    s3.dataset.zone = '12385888';
    s3.src = 'https://nap5k.com/tag.min.js';
    s3.async = true;
    s3.setAttribute('data-rmix-zone', '12385888');
    target.appendChild(s3);
  }
}

interface MonetagAdSlotProps {
  placement: 'feed' | 'reels';
  slotNumber: number;
  adsEnabled: boolean;
  isDarkMode?: boolean;
  rootRef?: React.RefObject<HTMLDivElement | null>;
}

export default function MonetagAdSlot({
  placement,
  slotNumber,
  adsEnabled,
  isDarkMode = true,
  rootRef,
}: MonetagAdSlotProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!adsEnabled) {
      cleanupMonetagAds();
      return;
    }

    const node = slotRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      {
        root: rootRef?.current ?? null,
        threshold: placement === 'reels' ? 0.45 : 0.25,
      }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [adsEnabled, placement, rootRef]);

  useEffect(() => {
    if (adsEnabled && isVisible) {
      injectMonetagScripts();
    }
  }, [adsEnabled, isVisible]);

  useEffect(() => {
    return () => {
      const remainingSlots = document.querySelectorAll('[data-rmix-ad-slot="true"]').length;
      if (remainingSlots <= 1) {
        cleanupMonetagAds();
      }
    };
  }, []);

  return (
    <div
      ref={slotRef}
      data-rmix-ad-slot="true"
      data-ad-placement={placement}
      data-ad-slot-number={slotNumber}
      data-ad-zones={AD_ZONES.join(',')}
      className={
        placement === 'reels'
          ? 'w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900/50 px-4 py-4 text-center'
          : `mx-4 my-3 rounded-xl border px-3 py-2 text-center ${
              isDarkMode
                ? 'bg-zinc-900/40 border-zinc-800/70'
                : 'bg-zinc-50 border-zinc-200'
            }`
      }
    >
      <span className="text-[10px] text-zinc-500 uppercase tracking-widest block">
        Advertisement
      </span>
    </div>
  );
}
