
import React from 'react';
import { GameStats } from '../types';

interface PlayerStatusBarProps {
  stats: GameStats;
}

export const PlayerStatusBar: React.FC<PlayerStatusBarProps> = ({ stats }) => {
  const hpPercentage = Math.min(100, Math.max(0, (stats.hp / stats.maxHp) * 100));

  return (
    <div className="w-full bg-gray-900/80 backdrop-blur border-b border-gray-700 p-2 flex flex-wrap gap-4 items-center justify-between text-xs md:text-sm animate-fade-in-up shadow-lg z-20 sticky top-16">
       
       {/* HP Bar */}
       <div className="flex items-center gap-2 min-w-[120px]">
          <span className="text-red-500 font-bold">❤️ HP</span>
          <div className="w-24 h-3 bg-gray-700 rounded-full overflow-hidden relative">
             <div 
               className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all duration-500 ease-out"
               style={{ width: `${hpPercentage}%` }}
             />
          </div>
          <span className="text-gray-300">{stats.hp}/{stats.maxHp}</span>
       </div>

       {/* Objective */}
       <div className="flex-1 text-center truncate px-2 hidden md:block">
          <span className="text-amber-500 font-bold">⚡ الهدف: </span>
          <span className="text-gray-200">{stats.currentObjective || "استكشف العالم..."}</span>
       </div>

       {/* Location */}
       <div className="flex items-center gap-2 text-blue-300">
          <span>📍 {stats.location || "غير معروف"}</span>
       </div>

       {/* Inventory Preview */}
       <div className="relative group cursor-help">
          <div className="flex items-center gap-1 bg-gray-800 px-2 py-1 rounded border border-gray-600">
             <span>🎒</span>
             <span>{stats.inventory.length}</span>
          </div>
          {/* Tooltip Inventory */}
          <div className="absolute top-full right-0 mt-2 w-48 bg-gray-900 border border-gray-600 rounded-lg shadow-xl p-3 hidden group-hover:block z-50">
             <h4 className="font-bold text-gray-400 mb-2 border-b border-gray-700 pb-1">الحقيبة</h4>
             {stats.inventory.length === 0 ? (
                 <p className="text-gray-500">فارغة</p>
             ) : (
                 <ul className="list-disc list-inside text-gray-300">
                     {stats.inventory.map((item, i) => <li key={i}>{item}</li>)}
                 </ul>
             )}
          </div>
       </div>
    </div>
  );
};
