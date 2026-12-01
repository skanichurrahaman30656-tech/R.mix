"use client";
import React from 'react';
import { Film } from 'lucide-react';
import { ReelCardItem } from './ReelCardItem';
import MonetagAdSlot from '../shared/MonetagAdSlot';

import { Loader2 } from 'lucide-react';
export function ReelsPage({
  loadMoreRef,
  hasMorePosts,
  isLoadingMore,

  reelsFeed,
  setCreateMode,
  setShowCreatePost,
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
  handleEditPost,
  adsEnabled = true
}: any) {
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const [hasScrolledReels, setHasScrolledReels] = React.useState(false);
  const [unlockedSlotNumber, setUnlockedSlotNumber] = React.useState(0);

  const handleSlotVisible = React.useCallback((slotNum: number) => {
    setUnlockedSlotNumber((prev) => (slotNum > prev ? slotNum : prev));
  }, []);

  return (
    <div
      ref={scrollContainerRef}
      onScroll={(e) => {
        if (e.currentTarget.scrollTop > 80 && !hasScrolledReels) {
          setHasScrolledReels(true);
        }
      }}
      className="h-[calc(100vh-3.5rem-4rem)] snap-y snap-mandatory overflow-y-auto no-scrollbar px-2"
    >
      {reelsFeed.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
          <div className="p-5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
            <Film className="w-10 h-10" />
          </div>
          <div className="text-xl font-bold text-white">No Reels Uploaded Yet</div>
          <p className="text-xs text-zinc-400 max-w-xs">Upload your first short video reel to kickstart the Reels feed!</p>
          <button 
            onClick={() => {
              setCreateMode('reel');
              setShowCreatePost(true);
            }}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-full text-xs shadow-lg"
          >
            Create Reel
          </button>
        </div>
      ) : (
        reelsFeed.map((reelItem: any, index: number) => (
          <React.Fragment key={reelItem.id}>
            <ReelCardItem 
            reelItem={reelItem}
            activeReelId={activeReelId}
            setActiveReelId={setActiveReelId}
            isReelsMuted={isReelsMuted}
            setIsReelsMuted={setIsReelsMuted}
            handleReelTimeUpdate={handleReelTimeUpdate}
            toggleFollow={toggleFollow}
            followedUsers={followedUsers}
            handleLike={handleLike}
            handleShare={handleShare}
            handleToggleComments={handleToggleComments}
            handleBookmark={handleBookmark}
            openUserProfile={openUserProfile}
            user={user}
            handleCommentChange={handleCommentChange}
            submitComment={submitComment}
            handleDeletePost={handleDeletePost}
            handleEditPost={handleEditPost}
            setCreateMode={setCreateMode}
            setShowCreatePost={setShowCreatePost}
            adsEnabled={Boolean(adsEnabled) && hasScrolledReels && unlockedSlotNumber >= 1}
            bannerTriggerKey={unlockedSlotNumber || 1}
            />
            {(index + 1) % 3 === 0 && (
              <div className="w-full h-full min-h-[calc(100vh-3.5rem-4rem)] flex flex-col snap-start snap-always relative py-2">
                <MonetagAdSlot
                  placement="reels"
                  slotNumber={Math.floor((index + 1) / 3)}
                  adsEnabled={Boolean(adsEnabled) && hasScrolledReels}
                  isDarkMode={true}
                  rootRef={scrollContainerRef}
                  onSlotVisible={handleSlotVisible}
                />
              </div>
            )}
          </React.Fragment>
        ))
      )}
      {hasMorePosts && (
        <div ref={loadMoreRef} className="w-full flex items-center justify-center p-8 snap-start snap-always">
          {isLoadingMore ? <Loader2 className="w-8 h-8 animate-spin text-indigo-500" /> : <div className="h-8" />}
        </div>
      )}
    </div>
  );
}
