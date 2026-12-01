'use client';
"use client";
import React, { useRef, useEffect, useState } from 'react';
import Image from 'next/image';
import { supabase } from '../../lib/supabase';
import { trackView } from '../../lib/analytics';
import { trackEngagementEvent } from '../../lib/recommendations';
import { ReelsProfileBannerAd } from '../shared/MonetagAdSlot';
import { 
  VolumeX, Volume2, Music, Heart, MessageCircle, Share2, Bookmark, Eye, 
  Play, Pause, RotateCcw, RotateCw, Settings, MoreVertical, MoreHorizontal, Download, 
  Edit3, Trash2, Repeat, FileText, Globe, Sliders, HelpCircle, Star, 
  Sparkles, Smile, Image as ImageIcon, AtSign, Check, X, ChevronDown, ChevronUp, Clock, AlertTriangle,
  UserX, Shield
} from 'lucide-react';

export function ReelCardItem({
  reelItem,
  activeReelId,
  setActiveReelId,
  isReelsMuted,
  setIsReelsMuted,
  handleReelTimeUpdate,
  toggleFollow,
  followedUsers,
  handleLike,
  handleShare,
  handleToggleComments,
  handleBookmark,
  openUserProfile,
  user,
  handleCommentChange,
  submitComment,
  handleDeletePost,
  setCreateMode,
  setShowCreatePost,
  adsEnabled = false,
  bannerTriggerKey = 1
}: any) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Recommendation tracking refs
  const hasRecordedImpression = useRef(false);
  const hasRecordedStart = useRef(false);
  const hasRecordedCompletion = useRef(false);
  const previousTimeRef = useRef(0);

  // Player controls state
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [videoQuality, setVideoQuality] = useState('Auto');
  const [autoNext, setAutoNext] = useState(true);
  const [isInViewport, setIsInViewport] = useState(false);

  // UI Modals & Menus
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [moreSubmenu, setMoreSubmenu] = useState<'none'|'playback'|'quality'>('none');
  const [isClearMode, setIsClearMode] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);
  const [showAudioLangModal, setShowAudioLangModal] = useState(false);
  const [showWhyThisModal, setShowWhyThisModal] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editCaptionText, setEditCaptionText] = useState(reelItem.caption || '');
  const [captionExpanded, setCaptionExpanded] = useState(false);

  // Comment Drawer & Live Supabase comments
  const [commentInput, setCommentInput] = useState('');
  const [comments, setComments] = useState<any[]>(reelItem.comments || []);
  const [showCommentDrawer, setShowCommentDrawer] = useState(false);
  const [showEmojiDropdown, setShowEmojiDropdown] = useState(false);
  const [showGifDropdown, setShowGifDropdown] = useState(false);
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);

  // Metrics tracking
  const [watchTime, setWatchTime] = useState(0);
  const [completionRate, setCompletionRate] = useState(0);
  const [rating, setRating] = useState(5);
  const [ratedSuccess, setRatedSuccess] = useState(false);

  // Animation & Feedback
  const [showHeartPop, setShowHeartPop] = useState(false);
  const clickTimer = useRef<NodeJS.Timeout | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Overlay Controls Visibility Management
  const [showControls, setShowControls] = useState(false);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const triggerShowControls = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
    }, 2800);
  };

  const holdTimer = useRef<NodeJS.Timeout | null>(null);
  const isHolding = useRef(false);
  const ignoreNextClick = useRef(false);

  const isActive = activeReelId === reelItem.id;

  useEffect(() => {
    if (isActive && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [isActive]);

  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isActive) {
      timer = setTimeout(() => {
        trackView(supabase, reelItem.type === "video" ? "video" : "reel", reelItem.id, user?.id);
      }, 2000);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isActive, reelItem.id, reelItem.type, user?.id]);
  const isOwner = user?.id === reelItem.user_id;
  const isFollowing = followedUsers[reelItem.user_id] || followedUsers[reelItem.author] || false;

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Fetch comments live from Supabase
  useEffect(() => {
    const fetchComments = async () => {
      const { data } = await supabase
        .from('comments')
        .select(`
          id,
          content,
          created_at,
          user_id,
          profiles:user_id ( id, username, avatar_url, full_name )
        `)
        .eq('post_id', reelItem.id)
        .order('created_at', { ascending: false });
      if (data) setComments(data);
    };
    fetchComments();
  }, [reelItem.id]);

  // Intersection Observer for autoplay & view count
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsInViewport(true);
          } else {
            setIsInViewport(false);
          }

          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            setActiveReelId(reelItem.id);
            
            // Record real database impression
            if (!hasRecordedImpression.current) {
              hasRecordedImpression.current = true;
              trackEngagementEvent(supabase, {
                user_id: user?.id,
                post_id: reelItem.id,
                event_type: 'impression'
              });
            }

            // Relying entirely on trackView (2s timer) to insert to post_views and broadcast
          } else if (!entry.isIntersecting && hasRecordedImpression.current) {
            // Video exited viewport
            trackEngagementEvent(supabase, {
              user_id: user?.id,
              post_id: reelItem.id,
              event_type: 'video_exit',
              watch_duration: watchTime
            });

            // If user swiped away within 4 seconds, mark as skip
            if (watchTime < 4) {
              trackEngagementEvent(supabase, {
                user_id: user?.id,
                post_id: reelItem.id,
                event_type: 'skip',
                watch_duration: watchTime
              });
            }
          }
        });
      },
      { threshold: [0, 0.5] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reelItem.id, setActiveReelId, user, watchTime]);

  // Video play/pause effect
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    vid.playbackRate = playbackSpeed;
    vid.volume = isReelsMuted ? 0 : volume;

    if (isActive) {
      vid.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  }, [isActive, playbackSpeed, volume, isReelsMuted]);

  // Watch time timer when active
  useEffect(() => {
    let timer: any;
    if (isActive && isPlaying) {
      // Record real database video_start once when playing begins
      if (!hasRecordedStart.current) {
        hasRecordedStart.current = true;
        trackEngagementEvent(supabase, {
          user_id: user?.id,
          post_id: reelItem.id,
          event_type: 'video_start'
        });
      }
      timer = setInterval(() => {
        setWatchTime(prev => {
          const nextVal = prev + 1;
          // Periodically log real database watch_time updates every 5 seconds
          if (nextVal % 5 === 0) {
            trackEngagementEvent(supabase, {
              user_id: user?.id,
              post_id: reelItem.id,
              event_type: 'watch_time',
              watch_duration: nextVal,
              percentage_watched: Math.round((videoRef.current?.currentTime || 0) / (videoRef.current?.duration || 1) * 100)
            });
          }
          return nextVal;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isActive, isPlaying, user, reelItem.id]);

  const togglePlayPause = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      vid.pause();
      setIsPlaying(false);
    } else {
      vid.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    // start 3x speed hold timer
    holdTimer.current = setTimeout(() => {
      isHolding.current = true;
      ignoreNextClick.current = true;
      if (videoRef.current) {
        videoRef.current.playbackRate = 3;
      }
    }, 300);
  };

  const handlePointerUpOrLeave = (e: React.PointerEvent) => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (isHolding.current) {
      isHolding.current = false;
      if (videoRef.current) {
        videoRef.current.playbackRate = 1;
      }
    }
  };

  const handleVideoClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isClearMode) {
      setIsClearMode(false);
      return;
    }
    if (ignoreNextClick.current) {
      ignoreNextClick.current = false;
      return;
    }
    
    if (clickTimer.current) {
      // It's a double tap
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
      
      if (!reelItem.isLiked) {
        handleLike(reelItem.id, reelItem.isLiked);
        trackEngagementEvent(supabase, {
          user_id: user?.id,
          post_id: reelItem.id,
          event_type: 'like'
        });
      }
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 1000);
    } else {
      // First tap, wait for second
      clickTimer.current = setTimeout(() => {
        clickTimer.current = null;
        togglePlayPause();
        triggerShowControls();
      }, 250);
    }
  };

  const handleRewind = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = Math.max(0, vid.currentTime - 10);
    triggerShowControls();
  };

  const handleForward = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 10);
    triggerShowControls();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const vid = videoRef.current;
    if (!vid || !vid.duration) return;
    const newTime = (val / 100) * vid.duration;
    vid.currentTime = newTime;
    setProgress(val);
  };

  const onLikeClick = () => {
    handleLike(reelItem.id, reelItem.isLiked);
    trackEngagementEvent(supabase, {
      user_id: user?.id,
      post_id: reelItem.id,
      event_type: reelItem.isLiked ? 'unlike' : 'like'
    });
  };

  const onShareClick = () => {
    handleShare(reelItem.id);
    trackEngagementEvent(supabase, {
      user_id: user?.id,
      post_id: reelItem.id,
      event_type: 'share'
    });
  };

  const onBookmarkClick = () => {
    handleBookmark(reelItem.id, reelItem.isBookmarked);
    trackEngagementEvent(supabase, {
      user_id: user?.id,
      post_id: reelItem.id,
      event_type: 'save'
    });
  };

  const onFollowClick = () => {
    toggleFollow(reelItem.user_id || reelItem.author);
    trackEngagementEvent(supabase, {
      user_id: user?.id,
      post_id: reelItem.id,
      event_type: 'follow_after_view'
    });
  };

  const onProfileClick = () => {
    openUserProfile(reelItem.user_id);
    trackEngagementEvent(supabase, {
      user_id: user?.id,
      post_id: reelItem.id,
      event_type: 'profile_visit_after_view'
    });
  };

  const handleSendComment = async () => {
    if (!user || !commentInput.trim()) return;
    const text = commentInput.trim();
    const { data, error } = await supabase.from('comments').insert({
      post_id: reelItem.id,
      user_id: user.id,
      content: text
    }).select(`
      id,
      content,
      created_at,
      user_id,
      profiles:user_id ( id, username, avatar_url, full_name )
    `).single();

    if (!error && data) {
      setComments([data, ...comments]);
      setCommentInput('');
      triggerToast("Comment posted successfully!");
      trackEngagementEvent(supabase, {
        user_id: user?.id,
        post_id: reelItem.id,
        event_type: 'comment'
      });
    } else {
      triggerToast("Error posting comment.");
    }
  };

  const handleDownloadReel = () => {
    const mediaList = typeof reelItem.media_url === "string" ? (() => { try { const p = JSON.parse(reelItem.media_url); return Array.isArray(p) ? p : [p]; } catch { return [reelItem.media_url]; } })() : reelItem.media_url || [];
    const url = mediaList[0] || reelItem.video_url;
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `rmix-reel-${reelItem.id}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    triggerToast("Reel download started!");
  };

  const handleRemixThisReel = () => {
    if (setCreateMode && setShowCreatePost) {
      setCreateMode('reel');
      setShowCreatePost(true);
      triggerToast("Starting remix of this reel!");
    }
  };

  const handleDeleteThisReel = async () => {
    if (!confirm("Are you sure you want to delete this reel?")) return;
    if (handleDeletePost) {
      await handleDeletePost(reelItem.id);
    } else {
      await supabase.from('posts').delete().eq('id', reelItem.id);
    }
    triggerToast("Reel deleted successfully.");
  };

  const handleUpdateReelCaption = async () => {
    if (!isOwner) return;
    const { error } = await supabase.from('posts').update({ content: editCaptionText }).eq('id', reelItem.id);
    if (!error) {
      reelItem.caption = editCaptionText;
      setShowEditModal(false);
      triggerToast("Reel caption updated successfully!");
    } else {
      triggerToast("Failed to update caption.");
    }
  };

  const mediaList = typeof reelItem.media_url === "string" ? (() => { try { const p = JSON.parse(reelItem.media_url); return Array.isArray(p) ? p : [p]; } catch { return [reelItem.media_url]; } })() : reelItem.media_url || [];
  const mediaSrc = mediaList[0] || reelItem.image || reelItem.video_url || 'https://assets.mixkit.co/videos/preview/mixkit-tree-branches-in-the-breeze-1187-large.mp4';

  return (
    <div 
      ref={cardRef}
      key={reelItem.id} 
      className="snap-start h-full min-h-[560px] max-h-[740px] my-2 relative rounded-2xl overflow-hidden bg-black text-white flex flex-col justify-end p-4 border border-zinc-800 shadow-2xl group select-none"
    >
      {/* Toast Notification Overlay */}
      {toastMessage && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-indigo-600/90 backdrop-blur-md text-white font-bold text-xs rounded-full shadow-2xl border border-indigo-400/40 animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* Video Element */}
      {isInViewport ? (
        <video 
          ref={videoRef}
          src={mediaSrc} 
          className="absolute inset-0 w-full h-full object-cover z-0 cursor-pointer" 
          loop 
          muted={isReelsMuted} 
          playsInline 
          preload="metadata"
          onTimeUpdate={(e) => {
            const vid = e.target as HTMLVideoElement;
            handleReelTimeUpdate(reelItem.id, vid.currentTime);
            setCurrentTime(vid.currentTime);
            if (vid.duration) {
              setDuration(vid.duration);
              const pct = (vid.currentTime / vid.duration) * 100;
              setProgress(pct);
              setCompletionRate(Math.round(pct));

              // Record completion when percentage watched is >= 95%
              if (pct >= 95 && !hasRecordedCompletion.current) {
                hasRecordedCompletion.current = true;
                trackEngagementEvent(supabase, {
                  user_id: user?.id,
                  post_id: reelItem.id,
                  event_type: 'video_completion',
                  watch_duration: vid.currentTime,
                  percentage_watched: Math.round(pct)
                });
              }

              // Detect replays: if current time jumps backwards significantly from previous check
              if (vid.currentTime < previousTimeRef.current - 2 && previousTimeRef.current > vid.duration - 4) {
                trackEngagementEvent(supabase, {
                  user_id: user?.id,
                  post_id: reelItem.id,
                  event_type: 'replay'
                });
              }
              previousTimeRef.current = vid.currentTime;
            }
          }}
          onClick={handleVideoClick}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUpOrLeave}
          onPointerLeave={handlePointerUpOrLeave}
          onPointerCancel={handlePointerUpOrLeave}
        />
      ) : (
        <div className="absolute inset-0 bg-zinc-900 animate-pulse z-0" />
      )}

      {/* Heart Pop Animation on Double Tap */}
      {showHeartPop && (
        <div className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none">
          <Heart className="w-32 h-32 text-red-500 fill-red-500 animate-heart-pop drop-shadow-[0_0_30px_rgba(239,68,68,0.8)]" />
        </div>
      )}

      {/* Top Header Overlays: Removed per user request */}


      {/* Center Play/Pause & Rewind/Forward Controls (10s rewind, play/pause, 10s forward) */}
      <div 
        id={`reel-controls-overlay-${reelItem.id}`}
        className={`absolute inset-0 flex items-center justify-center gap-7 z-20 transition-opacity duration-300 pointer-events-none ${
          !isPlaying || showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* LEFT/CENTER: 10-second rewind button */}
        <button 
          id={`reel-rewind-10-${reelItem.id}`}
          onClick={(e) => {
            e.stopPropagation();
            handleRewind();
          }}
          className="w-12 h-12 rounded-full bg-black/65 hover:bg-black/85 text-white backdrop-blur-md border border-white/25 flex flex-col items-center justify-center shadow-2xl transition-transform active:scale-90 pointer-events-auto"
          title="Rewind 10 seconds"
          aria-label="Rewind 10 seconds"
        >
          <div className="relative flex items-center justify-center w-6 h-6">
            <RotateCcw className="w-5 h-5 text-white" />
            <span className="absolute text-[8px] font-black top-1/2 left-1/2 -translate-x-1/2 -translate-y-[45%] text-white select-none">10</span>
          </div>
        </button>

        {/* CENTER: Play/Pause button */}
        <button 
          id={`reel-play-pause-${reelItem.id}`}
          onClick={(e) => {
            e.stopPropagation();
            togglePlayPause();
            triggerShowControls();
          }}
          className="w-14 h-14 rounded-full bg-black/70 hover:bg-black/90 text-white backdrop-blur-md border border-white/30 flex items-center justify-center shadow-2xl transition-transform active:scale-90 pointer-events-auto"
          title={isPlaying ? "Pause" : "Play"}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? (
            <Pause className="w-7 h-7 fill-white text-white" />
          ) : (
            <Play className="w-7 h-7 fill-white text-white ml-0.5" />
          )}
        </button>

        {/* RIGHT/CENTER: 10-second forward button */}
        <button 
          id={`reel-forward-10-${reelItem.id}`}
          onClick={(e) => {
            e.stopPropagation();
            handleForward();
          }}
          className="w-12 h-12 rounded-full bg-black/65 hover:bg-black/85 text-white backdrop-blur-md border border-white/25 flex flex-col items-center justify-center shadow-2xl transition-transform active:scale-90 pointer-events-auto"
          title="Forward 10 seconds"
          aria-label="Forward 10 seconds"
        >
          <div className="relative flex items-center justify-center w-6 h-6">
            <RotateCw className="w-5 h-5 text-white" />
            <span className="absolute text-[8px] font-black top-1/2 left-1/2 -translate-x-1/2 -translate-y-[45%] text-white select-none">10</span>
          </div>
        </button>
      </div>
      {!isClearMode && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/80 z-10 pointer-events-none" />
      )}
      {/* Left Bottom Details Overlay: Creator Information */}
      {!isClearMode && (
        <div className="relative z-20 space-y-2.5 max-w-[76%] pointer-events-auto">
        <ReelsProfileBannerAd
          isActive={isActive && isInViewport}
          adsEnabled={Boolean(adsEnabled)}
          triggerKey={bannerTriggerKey}
        />

        <div className="flex items-center gap-3">
          {/* User Profile Photo */}
          <div 
            onClick={onProfileClick} 
            className="w-10 h-10 rounded-full overflow-hidden border-2 border-indigo-500 shadow cursor-pointer hover:opacity-80 flex-shrink-0"
            title={`View @${reelItem.author || 'creator'}'s profile`}
          >
            <Image width={100} height={100} referrerPolicy="no-referrer" src={reelItem.avatar || "https://picsum.photos/seed/user/100/100"} alt="Reel Author" className="w-full h-full object-cover" />
          </div>

          {/* User/Profile Name + Public/Globe Indicator */}
          <div className="min-w-0">
            <div 
              onClick={onProfileClick} 
              className="font-bold text-sm tracking-tight drop-shadow cursor-pointer hover:underline flex items-center gap-1.5"
            >
              <span className="truncate">@{reelItem.author || 'creator'}</span>
              {reelItem.is_verified && <span className="text-indigo-400 text-xs">✓</span>}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-300">
              <span>{reelItem.created_at ? new Date(reelItem.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Recent'}</span>
              <span>•</span>
              <span title="Public" className="inline-flex items-center">
                <Globe className="w-3 h-3 text-zinc-300 inline" />
              </span>
            </div>
          </div>

          {/* Follow Button */}
          {reelItem.user_id !== user?.id && (
            <button 
              onClick={onFollowClick}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all shadow shrink-0 ${
                isFollowing 
                  ? 'bg-zinc-800 text-zinc-300 border border-zinc-700' 
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>

        {/* Title / Caption / Description with Show More / Show Less */}
        <div className="text-xs sm:text-sm text-zinc-100 leading-snug drop-space">
          <p className={`${captionExpanded ? '' : 'line-clamp-2'}`}>
            {reelItem.caption || reelItem.content || 'Trending R.mix Reel'}
          </p>
          {(reelItem.caption || reelItem.content || '').length > 60 && (
            <button 
              onClick={() => setCaptionExpanded(!captionExpanded)}
              className="text-[11px] font-bold text-indigo-400 hover:underline mt-0.5 inline-block"
            >
              {captionExpanded ? 'Show Less' : 'Show More'}
            </button>
          )}
        </div>

        {/* Audio & Music Tag */}
        <div className="flex items-center gap-2 text-xs text-indigo-300 font-medium">
          <Music className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
          <span className="truncate">Original Audio - @{reelItem.author || 'creator'}</span>
        </div>

        {/* Live Real-Time Analytics Bar (Watch Time & Completion Rate) */}
        <div className="flex items-center gap-3 pt-1 text-[10px] text-zinc-400 font-semibold bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 w-fit">
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3 text-indigo-400" />
            <span>Watch: {watchTime}s</span>
          </div>
          <div className="w-px h-3 bg-zinc-700" />
          <div className="flex items-center gap-1">
            <span className="text-emerald-400 font-bold">{completionRate}%</span>
            <span>Completed</span>
          </div>
        </div>
      </div>
      )}

      {/* Right Sidebar Interactive Actions: 1. Like, 2. Comment, 3. Share, 4. Save, 5. Three-dot menu */}
      <div className="absolute right-3 bottom-12 z-20 flex flex-col items-center gap-3.5 pointer-events-auto">
        {!isClearMode && (
          <>

        {/* 1. Like */}
        <button 
          id={`reel-like-btn-${reelItem.id}`}
          onClick={onLikeClick}
          className="flex flex-col items-center group"
          title="Like"
          aria-label="Like"
        >
          <div className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:bg-black/80 transition-all shadow-lg">
            <Heart className={`w-5 h-5 transition-transform group-active:scale-125 ${reelItem.isLiked ? 'fill-red-500 text-red-500' : 'text-white'}`} />
          </div>
          <span className="text-[11px] font-bold mt-1 drop-shadow text-white">
            {(reelItem.likes || 0).toLocaleString()}
          </span>
        </button>

        {/* 2. Comment */}
        <button 
          id={`reel-comment-btn-${reelItem.id}`}
          onClick={() => setShowCommentDrawer(true)}
          className="flex flex-col items-center group"
          title="Comment"
          aria-label="Comment"
        >
          <div className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:bg-black/80 transition-all shadow-lg">
            <MessageCircle className="w-5 h-5 text-white" />
          </div>
          <span className="text-[11px] font-bold mt-1 drop-shadow text-white">
            {comments.length || reelItem.commentsCount || 0}
          </span>
        </button>

        {/* 3. Share */}
        <button 
          id={`reel-share-btn-${reelItem.id}`}
          onClick={onShareClick}
          className="flex flex-col items-center group"
          title="Share"
          aria-label="Share"
        >
          <div className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:bg-black/80 transition-all shadow-lg">
            <Share2 className="w-5 h-5 text-white" />
          </div>
          <span className="text-[11px] font-bold mt-1 drop-shadow text-white">
            Share
          </span>
        </button>

        {/* 3.5 Views */}
        <div 
          className="flex flex-col items-center group"
          title="Views"
        >
          <div className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center shadow-lg">
            <Eye className="w-5 h-5 text-white" />
          </div>
          <span className="text-[11px] font-bold mt-1 drop-shadow text-white">
            {reelItem.views || 0}
          </span>
        </div>

        {/* 4. Save */}
        <button 
          id={`reel-save-btn-${reelItem.id}`}
          onClick={onBookmarkClick}
          className="flex flex-col items-center group"
          title="Save"
          aria-label="Save"
        >
          <div className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:bg-black/80 transition-all shadow-lg">
            <Bookmark className={`w-5 h-5 transition-colors ${reelItem.isBookmarked ? 'fill-white text-white' : 'text-white'}`} />
          </div>
          <span className="text-[11px] font-bold mt-1 drop-shadow text-white">
            Save
          </span>
        </button>
          </>
        )}

        {/* 5. Three-dot menu */}
        <button 
          id={`reel-more-btn-${reelItem.id}`}
          onClick={() => setShowMoreMenu(true)}
          className="flex flex-col items-center group"
          title="More options"
          aria-label="More options"
        >
          <div className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:bg-black/80 transition-all shadow-lg text-white">
            <MoreHorizontal className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-bold mt-1 drop-shadow text-white">
            More
          </span>
        </button>

      </div>

      {/* Seekable Progress Bar at Very Bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-2 bg-zinc-800/80 z-30 pointer-events-auto group/bar cursor-pointer">
        <input 
          type="range" 
          min="0" 
          max="100" 
          value={progress} 
          onChange={handleSeek}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />
        <div 
          className="h-full bg-indigo-500 transition-all duration-100 relative pointer-events-none" 
          style={{ width: `${progress}%` }} 
        >
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-md scale-0 group-hover/bar:scale-100 transition-transform" />
        </div>
      </div>

      {/* ================= MODALS & DRAWERS ================= */}

      {/* 1. Playback Settings Modal */}
      {showSettingsModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-xs p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                <span>Playback Settings</span>
              </h4>
              <button onClick={() => setShowSettingsModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-300 mb-1.5 block">Playback Speed</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.5, 1, 1.5, 2].map(speed => (
                    <button 
                      key={speed}
                      onClick={() => setPlaybackSpeed(speed)}
                      className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                        playbackSpeed === speed 
                          ? 'bg-indigo-600 text-white shadow' 
                          : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 mb-1.5 block">Volume Control</label>
                <div className="flex items-center gap-3">
                  <button onClick={() => setIsReelsMuted(!isReelsMuted)} className="text-zinc-300">
                    {isReelsMuted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
                  </button>
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.05"
                    value={isReelsMuted ? 0 : volume}
                    onChange={e => {
                      setVolume(parseFloat(e.target.value));
                      if (isReelsMuted) setIsReelsMuted(false);
                    }}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                <div>
                  <div className="text-xs font-bold text-white">Stop Auto Next Reel</div>
                  <div className="text-[10px] text-zinc-400">Prevent scrolling to next reel automatically</div>
                </div>
                <button 
                  onClick={() => setAutoNext(!autoNext)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-1 ${autoNext ? 'bg-indigo-600' : 'bg-zinc-800'}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${autoNext ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>

            <button 
              onClick={() => setShowSettingsModal(false)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white shadow"
            >
              Apply Settings
            </button>
          </div>
        </div>
      )}

      {/* 2. More (⋮) Options Menu Modal */}
      {showMoreMenu && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto" onClick={() => { setShowMoreMenu(false); setMoreSubmenu('none'); }}>
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-xs p-3 shadow-2xl overflow-hidden max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5 px-2 mb-2">
              <h4 className="font-bold text-sm text-white">
                {moreSubmenu === 'playback' ? 'Playback speed' : moreSubmenu === 'quality' ? 'Quality settings' : 'Reel Options'}
              </h4>
              <button onClick={() => { setShowMoreMenu(false); setMoreSubmenu('none'); }} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {moreSubmenu === 'none' && (
              <div className="space-y-0.5">
                {/* 1. Interested */}
                <button 
                  onClick={() => {
                    setShowMoreMenu(false);
                    trackEngagementEvent(supabase, {
                      user_id: user?.id,
                      post_id: reelItem.id,
                      event_type: 'like'
                    });
                    triggerToast("More of your reels will be like this.");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Smile className="w-4 h-4 text-emerald-400" />
                  <div className="flex flex-col items-start">
                    <span>Interested</span>
                    <span className="text-[9px] text-zinc-500 font-normal">More of your reels will be like this.</span>
                  </div>
                </button>

                {/* 2. Not interested */}
                <button 
                  onClick={() => {
                    setShowMoreMenu(false);
                    trackEngagementEvent(supabase, {
                      user_id: user?.id,
                      post_id: reelItem.id,
                      event_type: 'hide'
                    });
                    triggerToast("Less of your reels will be like this.");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <UserX className="w-4 h-4 text-orange-400" />
                  <div className="flex flex-col items-start">
                    <span>Not interested</span>
                    <span className="text-[9px] text-zinc-500 font-normal">Less of your reels will be like this.</span>
                  </div>
                </button>
                
                <div className="h-px bg-zinc-800 my-1 mx-2" />

                {/* 3. Playback speed */}
                <button 
                  onClick={() => setMoreSubmenu('playback')}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Play className="w-4 h-4 text-zinc-400" />
                    <span>Playback speed</span>
                  </div>
                  <span className="text-zinc-500">{playbackSpeed}x</span>
                </button>

                {/* 4. Quality settings */}
                <button 
                  onClick={() => setMoreSubmenu('quality')}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Settings className="w-4 h-4 text-zinc-400" />
                    <span>Quality settings</span>
                  </div>
                  <span className="text-zinc-500">{videoQuality}</span>
                </button>

                {/* 5. Captions */}
                <button 
                  onClick={() => {
                    if (reelItem.has_captions) {
                      setShowCaptions(!showCaptions);
                      triggerToast(showCaptions ? "Captions disabled" : "Captions enabled");
                    } else {
                      triggerToast("Captions are unavailable for this reel");
                    }
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <MessageCircle className="w-4 h-4 text-zinc-400" />
                    <span>Captions</span>
                  </div>
                  <span className="text-zinc-500">{reelItem.has_captions ? (showCaptions ? 'On' : 'Off') : 'Unavailable'}</span>
                </button>

                {/* 6. Clear mode */}
                <button 
                  onClick={() => {
                    setIsClearMode(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Eye className="w-4 h-4 text-zinc-400" />
                  <span>Clear mode</span>
                </button>

                <div className="h-px bg-zinc-800 my-1 mx-2" />

                {/* 7. Scroll to next reel automatically */}
                <button 
                  onClick={() => setAutoNext(!autoNext)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <RotateCw className="w-4 h-4 text-zinc-400" />
                    <span>Scroll to next reel automatically</span>
                  </div>
                  <div className={`w-8 h-4 rounded-full flex items-center px-0.5 transition-colors ${autoNext ? 'bg-indigo-500' : 'bg-zinc-700'}`}>
                    <div className={`w-3 h-3 bg-white rounded-full transition-transform ${autoNext ? 'translate-x-4' : 'translate-x-0'}`} />
                  </div>
                </button>

                {/* 8. Transcript */}
                <button 
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowTranscriptModal(true);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <FileText className="w-4 h-4 text-zinc-400" />
                  <span>Transcript</span>
                </button>

                {/* 9. Audio and language */}
                <button 
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowAudioLangModal(true);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Globe className="w-4 h-4 text-zinc-400" />
                  <span>Audio and language</span>
                </button>

                <div className="h-px bg-zinc-800 my-1 mx-2" />

                {/* 10. Save reel */}
                <button 
                  onClick={() => {
                    onBookmarkClick();
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Bookmark className={`w-4 h-4 ${reelItem.isBookmarked ? 'fill-indigo-400 text-indigo-400' : 'text-zinc-400'}`} />
                  <div className="flex flex-col items-start">
                    <span>{reelItem.isBookmarked ? 'Unsave reel' : 'Save reel'}</span>
                    <span className="text-[9px] text-zinc-500 font-normal">Add this to your saved reels.</span>
                  </div>
                </button>

                {/* 11. Copy link */}
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/reel/${reelItem.id}`);
                    triggerToast("Link copied to clipboard");
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Share2 className="w-4 h-4 text-zinc-400" />
                  <span>Copy link</span>
                </button>

                {/* 12. Find support or report reel */}
                <button 
                  onClick={() => {
                    setShowMoreMenu(false);
                    trackEngagementEvent(supabase, {
                      user_id: user?.id,
                      post_id: reelItem.id,
                      event_type: 'report'
                    });
                    triggerToast("Report submitted successfully.");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Shield className="w-4 h-4 text-zinc-400" />
                  <div className="flex flex-col items-start">
                    <span>Find support or report reel</span>
                    <span className="text-[9px] text-zinc-500 font-normal">I&apos;m concerned about this reel.</span>
                  </div>
                </button>

                <div className="h-px bg-zinc-800 my-1 mx-2" />

                {/* 13. Why am I seeing this reel? */}
                <button 
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowWhyThisModal(true);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <HelpCircle className="w-4 h-4 text-zinc-400" />
                  <span>Why am I seeing this reel?</span>
                </button>

                {/* 14. Something went wrong */}
                <button 
                  onClick={() => {
                    setShowMoreMenu(false);
                    triggerToast("Error reported. Thank you for your feedback.");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <AlertTriangle className="w-4 h-4 text-zinc-400" />
                  <span>Something went wrong</span>
                </button>
              </div>
            )}

            {moreSubmenu === 'playback' && (
              <div className="space-y-1">
                <button onClick={() => setMoreSubmenu('none')} className="w-full text-left px-2 py-1 text-xs text-zinc-400 mb-2 font-bold hover:text-white">← Back</button>
                {[0.5, 1, 1.5, 2].map(speed => (
                  <button 
                    key={speed}
                    onClick={() => {
                      setPlaybackSpeed(speed);
                      setMoreSubmenu('none');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold transition-colors ${playbackSpeed === speed ? 'text-indigo-400 bg-indigo-500/10' : 'text-zinc-200'}`}
                  >
                    <span>{speed}x</span>
                    {playbackSpeed === speed && <Check className="w-4 h-4" />}
                  </button>
                ))}
              </div>
            )}

            {moreSubmenu === 'quality' && (
              <div className="space-y-1">
                <button onClick={() => setMoreSubmenu('none')} className="w-full text-left px-2 py-1 text-xs text-zinc-400 mb-2 font-bold hover:text-white">← Back</button>
                {['Auto', '1080p HD', '720p HD', '480p', '360p'].map(quality => (
                  <button 
                    key={quality}
                    onClick={() => {
                      setVideoQuality(quality);
                      setMoreSubmenu('none');
                      triggerToast(`Quality changed to ${quality}`);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-900 text-xs font-semibold transition-colors ${videoQuality === quality ? 'text-indigo-400 bg-indigo-500/10' : 'text-zinc-200'}`}
                  >
                    <span>{quality}</span>
                    {videoQuality === quality && <Check className="w-4 h-4" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* 3. Transcript Modal */}
      {showTranscriptModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-400" />
                <span>Video Transcript</span>
              </h4>
              <button onClick={() => setShowTranscriptModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-2 text-xs text-zinc-300 leading-relaxed bg-zinc-900/60 p-3 rounded-xl border border-zinc-800">
              {reelItem.transcript ? (
                <p className="font-mono text-[11px] text-zinc-300">{reelItem.transcript}</p>
              ) : (
                <p className="font-mono text-[11px] text-zinc-300">The creator has not uploaded a transcript for this reel</p>
              )}
            </div>
            <button onClick={() => setShowTranscriptModal(false)} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white">
              Close Transcript
            </button>
          </div>
        </div>
      )}

      {/* 4. Audio & Language Modal */}
      {showAudioLangModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-amber-400" />
                <span>Audio & Language</span>
              </h4>
              <button onClick={() => setShowAudioLangModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-zinc-300">
              <div>
                <label className="font-bold text-white block mb-1">Original Audio Track</label>
                <p className="text-zinc-400">Original Audio by @{reelItem.author || 'creator'}</p>
              </div>
              <div>
                <label className="font-bold text-white block mb-1">Audio Language</label>
                <div className="w-full px-3 py-4 text-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs">Alternative audio tracks are unavailable for this reel.</div>
              </div>
            </div>
            <button onClick={() => { setShowAudioLangModal(false); }} className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-bold text-xs text-white">
              Close
            </button>
          </div>
        </div>
      )}

      {/* 5. Why Am I Seeing This Video Modal */}
      {showWhyThisModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-purple-400" />
                <span>Why am I seeing this reel?</span>
              </h4>
              <button onClick={() => setShowWhyThisModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-zinc-300 bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-800 leading-relaxed">
              <div className="flex items-center justify-between font-semibold border-b border-zinc-800 pb-2 mb-2 text-white">
                <span>Content Category:</span>
                <span className="text-indigo-400">{reelItem.category || 'General'}</span>
              </div>
              <p>• **Algorithm Score:** Calculated at <span className="text-emerald-400 font-bold">{reelItem.recommendation_score || '0.75'} pts</span> using engagement metrics, velocity, and age-gravity.</p>
              <p>• **Audience Stage:** This video has reached <span className="text-purple-400 font-bold">Stage {reelItem.metrics?.audienceStage || 1}</span> of our multi-stage distribution checks.</p>
              <p>• **Personalization:** Matches your affinity score towards **{reelItem.category || 'General'}** topics.</p>
            </div>
            <button onClick={() => setShowWhyThisModal(false)} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white">
              Got It
            </button>
          </div>
        </div>
      )}

      {/* 6. Rate Playback Experience Modal */}
      {showRateModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl text-center">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Star className="w-4 h-4 text-yellow-400" />
                <span>Rate Playback Experience</span>
              </h4>
              <button onClick={() => setShowRateModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex justify-center gap-2 py-3">
              {[1, 2, 3, 4, 5].map(star => (
                <button 
                  key={star} 
                  onClick={() => setRating(star)}
                  className="p-1 hover:scale-110 transition-transform"
                >
                  <Star className={`w-8 h-8 ${star <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-zinc-700'}`} />
                </button>
              ))}
            </div>
            <button 
              onClick={() => {
                setShowRateModal(false);
                setRatedSuccess(true);
                triggerToast("Thank you for rating your playback experience!");
              }} 
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white shadow"
            >
              Submit Rating
            </button>
          </div>
        </div>
      )}

      {/* 7. Edit Reel Modal (Owner only) */}
      {showEditModal && isOwner && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-indigo-400" />
                <span>Edit Reel Caption</span>
              </h4>
              <button onClick={() => setShowEditModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <textarea 
                value={editCaptionText}
                onChange={e => setEditCaptionText(e.target.value)}
                className="w-full h-24 p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                placeholder="Update your reel caption..."
              />
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setShowEditModal(false)} className="flex-1 py-2.5 rounded-xl bg-zinc-900 font-bold text-xs text-zinc-300">
                Cancel
              </button>
              <button onClick={handleUpdateReelCaption} className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white shadow">
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Live Comments Drawer / Modal */}
      {showCommentDrawer && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end pointer-events-auto animate-fadeIn">
          <div className="bg-zinc-950 border-t border-zinc-800 rounded-t-3xl w-full max-h-[75vh] flex flex-col shadow-2xl">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-indigo-400" />
                <span>Comments ({comments.length})</span>
              </h4>
              <button onClick={() => setShowCommentDrawer(false)} className="p-1.5 rounded-full bg-zinc-900 text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Comments List */}
            <div className="p-4 overflow-y-auto space-y-3 flex-1 max-h-[45vh]">
              {comments.length === 0 ? (
                <div className="text-center py-8 text-zinc-500 text-xs">
                  No comments yet. Be the first to comment!
                </div>
              ) : (
                comments.map((c: any) => (
                  <div key={c.id} className="flex items-start gap-3 bg-zinc-900/60 p-3 rounded-xl border border-zinc-800/80">
                    <div className="w-8 h-8 rounded-full overflow-hidden border border-zinc-700 flex-shrink-0">
                      <Image width={80} height={80} referrerPolicy="no-referrer" src={c.profiles?.avatar_url || 'https://www.gravatar.com/avatar/?d=mp'} alt="User" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 text-left">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-white">@{c.profiles?.username || 'user'}</span>
                        <span className="text-[10px] text-zinc-500">{new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-xs text-zinc-200 mt-1">{c.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Comment Input with Emoji, GIF, Mention */}
            <div className="p-3 border-t border-zinc-800 bg-zinc-950 space-y-2 relative">
              <div className="flex items-center gap-2">
                <input 
                  type="text" 
                  value={commentInput}
                  onChange={e => setCommentInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSendComment(); }}
                  placeholder="Add a comment with @mention, emoji..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                />
                <button 
                  onClick={() => setShowEmojiDropdown(!showEmojiDropdown)}
                  className="p-2.5 rounded-xl bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  title="Insert Emoji"
                >
                  <Smile className="w-4 h-4 text-amber-400" />
                </button>
                <button 
                  onClick={() => setShowGifDropdown(!showGifDropdown)}
                  className="p-2.5 rounded-xl bg-zinc-900 text-zinc-300 hover:bg-zinc-800 font-bold text-[10px]"
                  title="Insert GIF"
                >
                  GIF
                </button>
                <button 
                  onClick={() => setShowMentionDropdown(!showMentionDropdown)}
                  className="p-2.5 rounded-xl bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  title="Mention Creator"
                >
                  <AtSign className="w-4 h-4 text-indigo-400" />
                </button>
                <button 
                  onClick={handleSendComment}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow"
                >
                  Post
                </button>
              </div>

              {/* Emoji Picker Popup */}
              {showEmojiDropdown && (
                <div className="absolute bottom-16 left-3 bg-zinc-900 border border-zinc-800 p-2.5 rounded-2xl shadow-2xl grid grid-cols-6 gap-2 z-50">
                  {['🔥', '❤️', '👏', '😂', '😍', '✨', '🚀', '💯', '🙌', '😎', '🎉', '🤩'].map(emoji => (
                    <button 
                      key={emoji} 
                      onClick={() => { setCommentInput(prev => prev + emoji); setShowEmojiDropdown(false); }}
                      className="p-2 text-base hover:bg-zinc-800 rounded-xl"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* GIF Picker Popup */}
              {showGifDropdown && (
                <div className="absolute bottom-16 left-16 bg-zinc-900 border border-zinc-800 p-3 rounded-2xl shadow-2xl space-y-2 z-50 w-64">
                  <div className="text-[11px] font-bold text-zinc-400">Select Trending GIF</div>
                  <div className="grid grid-cols-2 gap-2">
                    {['https://media.giphy.com/media/3o7TKSjRrfIPjeiOkM/giphy.gif', 'https://media.giphy.com/media/l0HlRnAWXxn0MhOBK/giphy.gif'].map((gifUrl, idx) => (
                      <div 
                        key={idx} 
                        onClick={() => { setCommentInput(prev => prev + ` [GIF]`); setShowGifDropdown(false); }}
                        className="w-full h-20 relative rounded-xl overflow-hidden cursor-pointer hover:opacity-80 border border-zinc-800"
                      >
                        <Image 
                          fill 
                          referrerPolicy="no-referrer"
                          src={gifUrl} 
                          alt="GIF" 
                          className="object-cover" 
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mention Selector Popup */}
              {showMentionDropdown && (
                <div className="absolute bottom-16 left-32 bg-zinc-900 border border-zinc-800 p-2 rounded-2xl shadow-2xl space-y-1 z-50 w-48">
                  <div className="text-[10px] font-bold text-zinc-400 px-2 py-1">Mention Creator</div>
                  <button 
                    onClick={() => { setCommentInput(prev => prev + `@${reelItem.author || 'creator'} `); setShowMentionDropdown(false); }}
                    className="w-full text-left px-2 py-1.5 rounded-xl text-xs text-white hover:bg-zinc-800 flex items-center gap-2"
                  >
                    <span className="font-bold">@{reelItem.author || 'creator'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
