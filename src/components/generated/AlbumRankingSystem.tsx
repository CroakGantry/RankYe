import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronUp, ChevronDown, ChevronLeft, Trophy, Play, Pause, GripVertical } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  kanyeAlbums,
  getRandomAlbumPreviewUrl,
  albumHasPreview,
  type RankableAlbum,
} from '../../data/kanye-music';
import { useAudioPreview } from '../../hooks/use-audio-preview';

const STORAGE_KEY = 'rankye-album-order-v1';

type AlbumRankingSystemProps = {
  initialAlbums?: RankableAlbum[];
  onBack?: () => void;
};

const defaultAlbums: RankableAlbum[] = kanyeAlbums;

const loadSavedOrder = (defaultAlbumList: RankableAlbum[]): RankableAlbum[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const savedOrder: string[] = JSON.parse(saved);
      const albumMap = new Map(defaultAlbumList.map((a) => [a.id, a]));
      const reorderedAlbums: RankableAlbum[] = [];
      savedOrder.forEach((id, index) => {
        const album = albumMap.get(id);
        if (album) {
          reorderedAlbums.push({ ...album, rank: index + 1 });
          albumMap.delete(id);
        }
      });
      albumMap.forEach((album) => {
        reorderedAlbums.push({ ...album, rank: reorderedAlbums.length + 1 });
      });
      return reorderedAlbums;
    }
  } catch (e) {
    console.error('Failed to load saved album rankings:', e);
  }
  return defaultAlbumList;
};

const AudioWave = () => (
  <div className="flex items-center gap-[2px] h-3">
    {[0, 1, 2, 3].map((i) => (
      <motion.div
        key={i}
        className="w-[2px] bg-gradient-to-t from-cyan-400 to-cyan-300 rounded-full"
        animate={{
          height: ['6px', '12px', '6px'],
        }}
        transition={{
          duration: 0.5,
          repeat: Infinity,
          delay: i * 0.1,
          ease: 'easeInOut',
        }}
      />
    ))}
  </div>
);

export const AlbumRankingSystem = ({
  initialAlbums = defaultAlbums,
  onBack,
}: AlbumRankingSystemProps) => {
  const navigate = useNavigate();
  const handleBack = onBack ?? (() => navigate('/'));

  const [albums, setAlbums] = useState<RankableAlbum[]>(() => loadSavedOrder(initialAlbums));
  const { currentlyPlaying, toggle } = useAudioPreview();

  const [editingRankId, setEditingRankId] = useState<string | null>(null);
  const [editingRankValue, setEditingRankValue] = useState<string>('');
  const rankInputRef = useRef<HTMLInputElement>(null);

  const [draggedAlbumId, setDraggedAlbumId] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    try {
      const albumOrder = albums.map((a) => a.id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(albumOrder));
    } catch (e) {
      console.error('Failed to save album rankings:', e);
    }
  }, [albums]);

  const moveAlbum = useCallback((albumId: string, direction: 'up' | 'down') => {
    setAlbums((prevAlbums) => {
      const currentIndex = prevAlbums.findIndex((a) => a.id === albumId);
      if (currentIndex === -1) return prevAlbums;
      if (direction === 'up' && currentIndex === 0) return prevAlbums;
      if (direction === 'down' && currentIndex === prevAlbums.length - 1) return prevAlbums;
      const newAlbums = [...prevAlbums];
      const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      [newAlbums[currentIndex], newAlbums[targetIndex]] = [
        newAlbums[targetIndex],
        newAlbums[currentIndex],
      ];
      return newAlbums.map((album, index) => ({
        ...album,
        rank: index + 1,
        change:
          index < currentIndex
            ? ('down' as const)
            : index > currentIndex
              ? ('up' as const)
              : album.change,
      }));
    });
  }, []);

  const moveAlbumToPosition = useCallback((albumId: string, targetPosition: number) => {
    setAlbums((prevAlbums) => {
      const currentIndex = prevAlbums.findIndex((a) => a.id === albumId);
      if (currentIndex === -1) return prevAlbums;
      const targetIndex = Math.max(0, Math.min(targetPosition - 1, prevAlbums.length - 1));
      if (currentIndex === targetIndex) return prevAlbums;
      const newAlbums = [...prevAlbums];
      const [movedAlbum] = newAlbums.splice(currentIndex, 1);
      newAlbums.splice(targetIndex, 0, movedAlbum);
      return newAlbums.map((album, index) => ({
        ...album,
        rank: index + 1,
      }));
    });
  }, []);

  const startEditingRank = (albumId: string, currentRank: number) => {
    setEditingRankId(albumId);
    setEditingRankValue(currentRank.toString());
    setTimeout(() => {
      rankInputRef.current?.focus();
      rankInputRef.current?.select();
    }, 0);
  };

  const confirmRankEdit = () => {
    if (editingRankId) {
      const newPosition = parseInt(editingRankValue, 10);
      if (!isNaN(newPosition) && newPosition >= 1 && newPosition <= albums.length) {
        moveAlbumToPosition(editingRankId, newPosition);
      }
      setEditingRankId(null);
      setEditingRankValue('');
    }
  };

  const handleRankInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      confirmRankEdit();
    } else if (e.key === 'Escape') {
      setEditingRankId(null);
      setEditingRankValue('');
    }
  };

  const clearDragState = useCallback(() => {
    setDraggedAlbumId(null);
    setDragOverIndex(null);
  }, []);

  const handleDragStart = (e: React.DragEvent, albumId: string) => {
    setDraggedAlbumId(albumId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', albumId);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDragEnd = () => {
    clearDragState();
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedAlbumId) {
      moveAlbumToPosition(draggedAlbumId, targetIndex + 1);
    }
    clearDragState();
  };

  const handleAlbumPreviewToggle = (albumId: string) => {
    const previewUrl = getRandomAlbumPreviewUrl(albumId);
    toggle(albumId, previewUrl);
  };

  useEffect(() => {
    const onMouseUp = () => {
      if (draggedAlbumId) clearDragState();
    };
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  }, [draggedAlbumId, clearDragState]);

  return (
    <div className="min-h-screen bg-[#0f0f0f] py-6 px-3 sm:px-4 lg:px-6">
      <div className="max-w-[1400px] mx-auto">
        <div className="mb-6 flex items-center gap-3">
          <button
            onClick={handleBack}
            className={cn(
              'w-9 h-9 rounded-full flex items-center justify-center',
              'bg-gradient-to-br from-[#1a1a1a] to-[#0f0f0f]',
              'border border-white/10 hover:border-white/20',
              'text-white transition-all duration-300',
              'hover:shadow-lg hover:shadow-purple-500/20',
              'hover:scale-110 active:scale-95'
            )}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-3xl font-bold text-white">Top Albums</h1>
          <span className="text-sm text-gray-500 ml-auto">{albums.length} albums</span>
        </div>

        <div className="mb-6 max-w-md">
          <div className="bg-gradient-to-br from-[#1a1a1a] to-[#0f0f0f] rounded-xl p-4 border border-yellow-500/20">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-yellow-500/20 to-amber-500/20 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-yellow-500" />
              </div>
              {albums.length > 0 && (
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                    <img
                      src={albums[0].image}
                      alt={albums[0].title}
                      className="w-full h-full object-cover"
                      crossOrigin="anonymous"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-yellow-500">TOP ALBUM</h3>
                    <p className="text-sm font-bold text-white truncate">{albums[0].title}</p>
                    <p className="text-gray-400 text-xs">{albums[0].year}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
          {albums.map((album, index) => {
            const isPlaying = currentlyPlaying === album.id;
            const hasPreview = albumHasPreview(album.id);
            const isDragged = draggedAlbumId === album.id;
            const isDragOver = dragOverIndex === index;

            return (
              <div
                key={album.id}
                draggable
                onDragStart={(e) => handleDragStart(e, album.id)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={handleDragEnd}
                onDrop={(e) => handleDrop(e, index)}
                className={cn(
                  'group relative bg-gradient-to-b from-[#1a1a1a] to-[#111] rounded-lg overflow-hidden',
                  'border transition-all duration-200 cursor-grab active:cursor-grabbing',
                  isDragged && 'opacity-40 scale-95',
                  isDragOver && !isDragged && 'border-cyan-400/60 scale-[1.02]',
                  isPlaying
                    ? 'border-cyan-500/50 shadow-md shadow-cyan-500/20 ring-1 ring-cyan-500/30'
                    : 'border-white/5 hover:border-white/15'
                )}
              >
                <div
                  className={cn(
                    'relative aspect-square cursor-pointer',
                    !hasPreview && 'cursor-default'
                  )}
                  onClick={() => hasPreview && handleAlbumPreviewToggle(album.id)}
                >
                  <img
                    src={album.image}
                    alt={album.title}
                    className="w-full h-full object-cover"
                    crossOrigin="anonymous"
                    draggable={false}
                  />

                  {isPlaying && (
                    <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/40 via-blue-500/30 to-purple-500/40 mix-blend-multiply" />
                  )}

                  {hasPreview && (
                    <div
                      className={cn(
                        'absolute inset-0 flex items-center justify-center transition-all duration-150',
                        isPlaying ? 'bg-black/30' : 'bg-black/0 group-hover:bg-black/40'
                      )}
                    >
                      {isPlaying ? (
                        <div className="flex items-center gap-1">
                          <AudioWave />
                        </div>
                      ) : (
                        <Play
                          className={cn(
                            'w-7 h-7 text-white drop-shadow-lg transition-all duration-150',
                            'opacity-0 group-hover:opacity-100 scale-75 group-hover:scale-100'
                          )}
                          fill="white"
                        />
                      )}
                    </div>
                  )}

                  <div className="absolute top-1 left-1">
                    {editingRankId === album.id ? (
                      <input
                        ref={rankInputRef}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoFocus
                        value={editingRankValue}
                        onChange={(e) =>
                          setEditingRankValue(e.target.value.replace(/[^0-9]/g, ''))
                        }
                        onBlur={confirmRankEdit}
                        onKeyDown={handleRankInputKeyDown}
                        onClick={(e) => e.stopPropagation()}
                        className={cn(
                          'w-10 h-7 text-center text-sm font-black bg-black/80 text-white',
                          'border border-cyan-400 rounded outline-none backdrop-blur-sm'
                        )}
                      />
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditingRank(album.id, album.rank);
                        }}
                        className={cn(
                          'min-w-[1.75rem] h-7 px-1.5 text-sm font-black rounded',
                          'bg-black/70 backdrop-blur-sm text-white',
                          'hover:bg-cyan-500/80 hover:text-white transition-colors duration-150',
                          'border border-white/10 hover:border-cyan-400/60'
                        )}
                        title="Click to jump to rank"
                      >
                        {album.rank}
                      </button>
                    )}
                  </div>

                  <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-70 transition-opacity">
                    <GripVertical className="w-4 h-4 text-white drop-shadow" />
                  </div>
                </div>

                <div className="p-2">
                  <div
                    className={cn('cursor-pointer', hasPreview && 'hover:opacity-80')}
                    onClick={() => hasPreview && handleAlbumPreviewToggle(album.id)}
                  >
                    <h3 className="text-xs font-semibold text-white truncate leading-tight">
                      {album.title}
                    </h3>
                    <p className="text-[10px] text-gray-400 truncate mt-0.5">{album.year}</p>
                  </div>

                  <div className="flex items-center justify-between mt-1.5">
                    <div className="flex gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveAlbum(album.id, 'up');
                        }}
                        disabled={index === 0}
                        className={cn(
                          'w-6 h-6 rounded flex items-center justify-center transition-all duration-150',
                          'border border-white/10',
                          index === 0
                            ? 'opacity-20 cursor-not-allowed'
                            : 'hover:border-cyan-400/50 hover:bg-cyan-400/10 active:scale-90'
                        )}
                      >
                        <ChevronUp className="w-3.5 h-3.5 text-cyan-400" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveAlbum(album.id, 'down');
                        }}
                        disabled={index === albums.length - 1}
                        className={cn(
                          'w-6 h-6 rounded flex items-center justify-center transition-all duration-150',
                          'border border-white/10',
                          index === albums.length - 1
                            ? 'opacity-20 cursor-not-allowed'
                            : 'hover:border-orange-400/50 hover:bg-orange-400/10 active:scale-90'
                        )}
                      >
                        <ChevronDown className="w-3.5 h-3.5 text-orange-400" />
                      </button>
                    </div>
                    {isPlaying && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAlbumPreviewToggle(album.id);
                        }}
                        className="w-6 h-6 rounded flex items-center justify-center bg-cyan-500/20 border border-cyan-500/30"
                      >
                        <Pause className="w-3 h-3 text-cyan-400" fill="currentColor" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
